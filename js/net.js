import { WS_URL } from './config.js';
// Thin WebSocket client with auto-reconnect and typed message handlers.
export class Net {
  constructor() {
    this.handlers = {};
    this.open = false;
    this.ws = null;
    this.connect();
  }

  connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const override = new URLSearchParams(location.search).get('ws') || WS_URL;
    try {
      this.ws = new WebSocket(override || `${proto}://${location.host}/ws`);
    } catch {
      setTimeout(() => this.connect(), 2000);
      return;
    }
    this.ws.onopen = () => { this.open = true; this.emit('open', {}); };
    this.ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m && m.type) this.emit(m.type, m);
    };
    this.ws.onclose = () => {
      const was = this.open;
      this.open = false;
      if (was) this.emit('close', {});
      setTimeout(() => this.connect(), 2000);
    };
    this.ws.onerror = () => {};
  }

  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, msg) { (this.handlers[type] || []).forEach((f) => f(msg)); }
  send(type, data = {}) {
    if (this.open && this.ws.readyState === 1) this.ws.send(JSON.stringify({ type, ...data }));
  }
}