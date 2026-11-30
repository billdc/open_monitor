import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { SettingsApp } from './settings/SettingsApp';
import { WidgetApp } from './widget/WidgetApp';

function Root() {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'settings') {
    return <SettingsApp />;
  }
  return <WidgetApp />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
