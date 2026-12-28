const j = async (url, opts) => {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, data });
  return data;
};
export async function getAccount() { return j('/api/auth/status'); }
export async function signup(body) { return j('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }); }
export async function login(body) { return j('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }); }
export async function logout() { return j('/api/auth/logout', { method: 'POST' }); }
export async function submitScore(body) { return j('/api/leaderboard/submit', { method: 'POST', body: JSON.stringify(body) }); }
export async function getLeaderboard(mode = 'quick', limit = 20) { return j(`/api/leaderboard?mode=${encodeURIComponent(mode)}&limit=${limit}`); }
