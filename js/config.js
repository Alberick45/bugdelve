// Where is the multiplayer server?
//
// Leave WS_URL empty when the game page and the Node server are on the same host (the normal case:
// Render / Railway / Fly / a VPS / localhost). Set it only if you host the static files somewhere else
// (e.g. Vercel) and the WebSocket server elsewhere, for example:
//     export const WS_URL = 'wss://bugdelve-server.onrender.com/ws';
// For quick tests you can also pass it in the address bar: https://yoursite/?ws=wss://host/ws
export const WS_URL = '';