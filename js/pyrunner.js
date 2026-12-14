// Main-thread wrapper around the Python worker. Kills + restarts it on timeout.
export class PyRunner {
  constructor() {
    this.pending = new Map();
    this.nextId = 0;
    this.onStatus = () => {};
    this.start();
  }

  start() {
    this.ready = false;
    this.readyPromise = new Promise((res) => (this._resolveReady = res));
    this.worker = new Worker('js/pyworker.js');
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') {
        this.ready = true;
        this._resolveReady();
        this.onStatus('ready');
      } else if (m.type === 'fatal') {
        this.onStatus('error', m.error);
      } else if (m.type === 'result') {
        const p = this.pending.get(m.id);
        if (p) {
          clearTimeout(p.timer);
          this.pending.delete(m.id);
          p.resolve(m.result);
        }
      }
    };
    this.worker.onerror = (e) => this.onStatus('error', e.message);
    this.onStatus('loading');
  }

  async run(code, tests, timeout = 5000) {
    await this.readyPromise;
    const id = ++this.nextId;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.worker.terminate();
        this.pending.delete(id);
        resolve({ timeout: true });
        this.start();
      }, timeout);
      this.pending.set(id, { resolve, timer });
      this.worker.postMessage({ id, code, tests });
    });
  }
}