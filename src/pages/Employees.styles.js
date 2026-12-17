import { s as base } from './Availability.styles';

export const s = {
  ...base,
  layout: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 18, alignItems: 'start' },
  selected: { background: '#e8f0ef' },
  badge: { background: '#0f5f5a', color: '#fff', borderRadius: 4, padding: '1px 6px', fontSize: 12, marginLeft: 6 },
  clickable: { cursor: 'pointer' },
  label: { display: 'block', fontSize: 13, color: '#4d6663', marginBottom: 2 },
  field: { marginBottom: 10 },
};