import { s as base } from './Employees.styles';

export const s = {
  ...base,
  process: { border: '1px solid #d5dedd', borderRadius: 6, padding: 12, marginBottom: 12, background: '#f7faf9' },
  small: { ...base.input, width: 70 },
};