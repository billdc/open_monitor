import type {
  CpuMetrics,
  DiskMetrics,
  GpuMetrics,
  MemMetrics,
  MetricsSnapshot,
  MonitorConfig,
  NetworkMetrics,
  TempSensor,
} from '../../src/shared/types';

const VIRTUAL_NET_PATTERNS = [
  /^lo$/i,
  /loopback/i,
  /vethernet/i,
  /^docker/i,
  /^br-/i,
  /^veth/i,
  /^virbr/i,
  /^vmnet/i,
  /^vboxnet/i,
  /^tailscale/i,
  /^wg\d*/i,
  /^tun\d*/i,
  /^tap\d*/i,
  /^utun\d*/i,
  /^zt/i,
  /local area connection\*/i,
  /isatap/i,
  /teredo/i,
];

function isLoopbackInterface(name: string): boolean {
  return /^lo$/i.test(name) || /loopback/i.test(name);
}

function isVirtualInterface(name: string): boolean {
  return VIRTUAL_NET_PATTERNS.some((re) => re.test(name));
}

function toNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function extractRate(
  item: Record<string, unknown>,
  rateKey: string,
  deltaKey: string,
  gaugeKey: string,
): number {
  const direct = item[rateKey];
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return Math.max(0, direct);
  }
  // Only fall back to delta/elapsed when gauge is present and strictly larger than delta
  // (avoids treating cumulative boot counters on the very first frame as 1-second speed)
  const gauge = toNum(item[gaugeKey], 0);
  const delta = toNum(item[deltaKey], 0);
  const elapsed = toNum(item.time_since_update, 0);
  if (elapsed > 0 && delta > 0 && gauge > 0 && delta < gauge) {
    return delta / elapsed;
  }
  return 0;
}

function isPartitionOfExistingDisk(name: string, allDisks: Set<string>): boolean {
  // nvme0n1p1 -> nvme0n1
  const nvmeMatch = name.match(/^(nvme\d+n\d+)p\d+$/);
  if (nvmeMatch && allDisks.has(nvmeMatch[1])) return true;
  // mmcblk0p1 -> mmcblk0
  const mmcMatch = name.match(/^(mmcblk\d+)p\d+$/);
  if (mmcMatch && allDisks.has(mmcMatch[1])) return true;
  // sda1 -> sda, vda1 -> vda, xvda1 -> xvda
  const sdMatch = name.match(/^([a-z]+)\d+$/);
  if (sdMatch && allDisks.has(sdMatch[1])) return true;
  return false;
}

export interface RawGlancesPayload {
  cpu?: Record<string, unknown> | null;
  mem?: Record<string, unknown> | null;
  network?: Record<string, unknown>[] | null;
  diskio?: Record<string, unknown>[] | null;
  sensors?: Record<string, unknown>[] | null;
  gpu?: Record<string, unknown>[] | null;
}

export function normalizeGlancesPayload(
  raw: RawGlancesPayload,
  config: MonitorConfig,
): MetricsSnapshot {
  const cpu: CpuMetrics | null =
    raw.cpu && typeof raw.cpu === 'object'
      ? {
          total: toNum(raw.cpu.total),
          user: toNum(raw.cpu.user),
          system: toNum(raw.cpu.system),
          cores: Math.max(1, Math.round(toNum(raw.cpu.cpucore, 1))),
        }
      : null;

  const mem: MemMetrics | null =
    raw.mem && typeof raw.mem === 'object'
      ? {
          percent: toNum(raw.mem.percent),
          used: toNum(raw.mem.used),
          total: toNum(raw.mem.total),
        }
      : null;

  let network: NetworkMetrics | null = null;
  if (Array.isArray(raw.network)) {
    const valid = raw.network.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item.interface_name === 'string'),
    );
    const allInterfaces = valid
      .map((i) => String(i.interface_name))
      .filter((name) => !isLoopbackInterface(name));

    let chosen: Record<string, unknown>[];
    if (config.networkInterface && config.networkInterface !== 'auto') {
      chosen = valid.filter((i) => i.interface_name === config.networkInterface);
      if (chosen.length === 0) {
        chosen = valid.filter((i) => !isVirtualInterface(String(i.interface_name)));
      }
    } else {
      chosen = valid.filter((i) => !isVirtualInterface(String(i.interface_name)));
      if (chosen.length === 0) {
        chosen = valid.filter((i) => !isLoopbackInterface(String(i.interface_name)));
      }
    }

    let rxRate = 0;
    let txRate = 0;
    const activeInterfaces: string[] = [];

    for (const item of chosen) {
      const rx = extractRate(item, 'bytes_recv_rate_per_sec', 'bytes_recv', 'bytes_recv_gauge');
      const tx = extractRate(item, 'bytes_sent_rate_per_sec', 'bytes_sent', 'bytes_sent_gauge');
      rxRate += rx;
      txRate += tx;
      activeInterfaces.push(String(item.interface_name));
    }

    network = {
      rxRate,
      txRate,
      activeInterfaces,
      allInterfaces,
    };
  }

  let disk: DiskMetrics | null = null;
  if (Array.isArray(raw.diskio)) {
    const valid = raw.diskio.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item.disk_name === 'string'),
    );
    const diskNames = valid
      .map((d) => String(d.disk_name))
      .filter((n) => !/^loop\d+$/i.test(n) && !/^ram\d+$/i.test(n) && !/^zram\d+$/i.test(n));
    const diskSet = new Set(diskNames);
    const physicalNames = diskNames.filter((n) => !isPartitionOfExistingDisk(n, diskSet));

    let chosen: Record<string, unknown>[];
    if (config.diskDevice && config.diskDevice !== 'all') {
      chosen = valid.filter((d) => d.disk_name === config.diskDevice);
    } else {
      const physSet = new Set(physicalNames);
      chosen = valid.filter((d) => physSet.has(String(d.disk_name)));
    }

    let readRate = 0;
    let writeRate = 0;
    for (const item of chosen) {
      readRate += extractRate(item, 'read_bytes_rate_per_sec', 'read_bytes', 'read_bytes_gauge');
      writeRate += extractRate(item, 'write_bytes_rate_per_sec', 'write_bytes', 'write_bytes_gauge');
    }

    disk = {
      readRate,
      writeRate,
      allDisks: physicalNames.length > 0 ? physicalNames : diskNames,
    };
  }

  const gpus: GpuMetrics[] = [];
  if (Array.isArray(raw.gpu)) {
    for (let idx = 0; idx < raw.gpu.length; idx++) {
      const g = raw.gpu[idx];
      if (!g || typeof g !== 'object') continue;
      const tempRaw = g.temperature;
      const temp =
        typeof tempRaw === 'number' && Number.isFinite(tempRaw) && tempRaw > -20 && tempRaw < 150
          ? tempRaw
          : null;
      const fanRaw = g.fan_speed;
      const fanSpeed =
        typeof fanRaw === 'number' && Number.isFinite(fanRaw) ? fanRaw : null;

      gpus.push({
        id: String(g.gpu_id ?? `gpu${idx}`),
        name: String(g.name ?? `GPU ${idx}`),
        util: toNum(g.proc),
        memPercent: toNum(g.mem),
        temp,
        fanSpeed,
      });
    }
  }

  const sensors: TempSensor[] = [];
  if (Array.isArray(raw.sensors)) {
    for (const s of raw.sensors) {
      if (!s || typeof s !== 'object') continue;
      const type = String(s.type ?? '').toLowerCase();
      const unit = String(s.unit ?? 'C');
      const isTemp =
        type.includes('temp') ||
        unit === 'C' ||
        unit === '°C' ||
        unit === 'F' ||
        unit === '°F';
      if (!isTemp) continue;
      const value = toNum(s.value, Number.NaN);
      if (!Number.isFinite(value) || value <= -30 || value >= 150) continue;
      const label = String(s.label ?? 'Sensor').trim() || 'Sensor';
      sensors.push({
        id: `sensor:${label}`,
        label,
        value,
        unit: unit.replace('°', '') || 'C',
        source: 'sensor',
      });
    }
  }

  for (const g of gpus) {
    if (g.temp !== null) {
      const shortName = g.name
        .replace(/^NVIDIA\s+GeForce\s+/i, '')
        .replace(/^AMD\s+Radeon\s+/i, '')
        .trim();
      sensors.push({
        id: `gpu:${g.id}`,
        label: gpus.length > 1 ? `GPU ${shortName}` : 'GPU',
        value: g.temp,
        unit: 'C',
        source: 'gpu',
      });
    }
  }

  return {
    timestamp: Date.now(),
    cpu,
    mem,
    network,
    disk,
    gpus,
    sensors,
  };
}
