const line = '1px solid #d5dedd';

export const s = {
  page: { fontFamily: "'Segoe UI', sans-serif", color: '#14302e', padding: 20, maxWidth: 1100 },
  section: { border: line, borderRadius: 6, padding: 14, marginBottom: 18 },
  row: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 },
  input: { padding: '7px 10px', border: line, borderRadius: 4 },
  button: { padding: '8px 14px', border: 0, borderRadius: 4, background: '#0f5f5a', color: '#fff', cursor: 'pointer' },
  danger: { padding: '5px 10px', border: '1px solid #a3261b', borderRadius: 4, background: '#fff', color: '#a3261b', cursor: 'pointer' },
  table: { borderCollapse: 'collapse', width: '100%' },
  cell: { border: line, padding: '6px 10px', textAlign: 'left' },
  head: { border: line, padding: '6px 10px', textAlign: 'left', background: '#e8f0ef' },
  list: { maxHeight: 280, overflow: 'auto' },
  impactBad: { background: '#f6b8b1', padding: 8, borderRadius: 4, marginTop: 6 },
  impactOk: { background: '#d9efdc', padding: 8, borderRadius: 4, marginTop: 6 },
  note: { color: '#4d6663', fontSize: 13 },
  message: { color: '#a3261b', marginBottom: 10 },
};