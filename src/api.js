const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export async function api(path, method = 'GET', body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.needsConfirmation = data.needsConfirmation;
    throw err;
  }
  return data;
}