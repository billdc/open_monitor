import React from 'react';

interface SparklineProps {
  values: number[];
  max?: number;
  width?: number;
  height?: number;
  stroke: string;
  fill?: string;
}

export const Sparkline: React.FC<SparklineProps> = ({
  values,
  max = 100,
  width = 36,
  height = 16,
  stroke,
  fill,
}) => {
  if (values.length < 2) {
    return <svg width={width} height={height} className="shrink-0 opacity-40" />;
  }

  const ceiling = Math.max(max, ...values, 1);
  const stepX = width / (values.length - 1);
  const padY = 1.5;
  const usableH = height - padY * 2;

  const points = values.map((v, i) => {
    const x = i * stepX;
    const clamped = Math.max(0, Math.min(ceiling, v));
    const y = padY + usableH * (1 - clamped / ceiling);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L ${width.toFixed(1)},${height} L 0,${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
    >
      {fill && <path d={areaPath} fill={fill} />}
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
