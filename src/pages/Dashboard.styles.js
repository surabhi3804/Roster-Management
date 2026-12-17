import { s as base } from './Availability.styles';

export const s = {
  ...base,
  cards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 18 },
  card: { border: '1px solid #d5dedd', borderRadius: 6, padding: 14, background: '#f7faf9' },
  number: { fontSize: 28, fontWeight: 600, color: '#0f5f5a' },
  numberBad: { fontSize: 28, fontWeight: 600, color: '#a3261b' },
  label: { fontSize: 13, color: '#4d6663' },
  split: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 18, alignItems: 'start' },
  item: { padding: 6, marginBottom: 4, background: '#f6b8b1', borderRadius: 4 },
  pending: { padding: 6, marginBottom: 4, background: '#ffe0a3', borderRadius: 4 },
};