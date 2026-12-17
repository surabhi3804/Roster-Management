const line = '1px solid #d5dedd';
const cell = { border: line, padding: '4px 6px', textAlign: 'center', minWidth: 28, fontSize: 13 };
const name = { ...cell, textAlign: 'left', position: 'sticky', left: 0, minWidth: 150, whiteSpace: 'nowrap' };

export const s = {
  page: { fontFamily: "'Segoe UI', sans-serif", color: '#14302e', background: '#fff', padding: 20 },
  bar: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 },
  input: { padding: '7px 10px', border: line, borderRadius: 4 },
  button: { padding: '8px 14px', border: 0, borderRadius: 4, background: '#0f5f5a', color: '#fff', cursor: 'pointer' },
  scroll: { overflow: 'auto', maxHeight: '62vh', border: line },
  table: { borderCollapse: 'collapse', width: '100%' },
  head: { ...cell, background: '#e8f0ef', position: 'sticky', top: 0, zIndex: 1 },
  corner: { ...name, background: '#e8f0ef', top: 0, zIndex: 2 },
  name: { ...name, background: '#fff' },
  cell,
  panel: { marginTop: 16, padding: 12, border: line, borderRadius: 6 },
  message: { color: '#a3261b', margin: '8px 0' },
};

export const colors = {
  WORK: '#ffffff', WEEKLY_OFF: '#e3e8e8', LEAVE: '#ffe0a3',
  COMP_OFF: '#e4d7f5', HOLIDAY: '#cfe3fa', NO_DUTY: '#ece9df', GAP: '#f6b8b1', OK: '#d9efdc',
};