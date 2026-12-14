import WebSocket from 'ws';
const mk = (name, color, room, floors) => new Promise((res) => {
  const ws = new WebSocket('ws://localhost:8080/ws');
  ws.on('open', () => { ws.send(JSON.stringify({ type: 'hello', name, color })); setTimeout(() => ws.send(JSON.stringify({ type: 'create', name: room, floors })), 200); res(ws); });
});
const a = await mk('Mira', '#e86a92', 'Friday Night Bugs', 7);
const b = await mk('Kofi', '#5ac8fa', 'Pythonistas Only', 10);
const c = await mk('Zed', '#7bd88f', 'Quick Race', 5);
setTimeout(() => {}, 1e9);