import { s as base } from './Availability.styles';

export const s = {
  ...base,
  wide: { ...base.input, minWidth: 160 },
  members: { ...base.cell, maxWidth: 320, fontSize: 13 },
};