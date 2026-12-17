import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
// Dates are 'YYYY-MM-DD' strings so timezones can't shift a day
const date = { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ };
const name = { type: String, required: true, trim: true };

export const Pod = model('Pod', new Schema({
  name,
  leadId: { type: Schema.Types.ObjectId, ref: 'Employee' },
}));

export const Employee = model('Employee', new Schema({
  name,
  podId: ref('Pod'),
  preferredOff: { type: Number, min: 0, max: 6, default: 0 }, // 0 = Sunday
  maxLoad: { type: Number, default: 1.5 }, // includes temporary cover
}));

export const Brand = model('Brand', new Schema({ name }));

export const Process = model('Process', new Schema({
  brandId: ref('Brand'),
  type: { type: String, enum: ['CS', 'ACC', 'RETENTION', 'NDR', 'OTHER'], required: true },
  calendar: {
    type: String,
    enum: ['ALL_DAYS', 'HOLIDAYS_OFF', 'SUNDAYS_HOLIDAYS_OFF'],
    required: true,
  },
  minStaff: { type: Number, min: 1, default: 1 },
  dayMinStaff: [{ _id: false, day: Number, minStaff: Number }], // weekday overrides
  load: { type: Number, default: 0.25 }, // share of one person's day
}));

const assignment = new Schema({
  employeeId: ref('Employee'),
  processId: ref('Process'),
  role: { type: String, enum: ['PRIMARY', 'BACKUP'], default: 'PRIMARY' },
});
assignment.index({ employeeId: 1, processId: 1 }, { unique: true });
export const Assignment = model('Assignment', assignment);

export const Leave = model('Leave', new Schema({
  employeeId: ref('Employee'),
  date,
  type: { type: String, enum: ['PLANNED', 'COMP_OFF', 'UNAVAILABLE'], required: true },
  status: { type: String, enum: ['PENDING', 'APPROVED'], default: 'APPROVED' },
}));

export const Holiday = model('Holiday', new Schema({
  date: { ...date, unique: true },
  name,
}));

export const Roster = model('Roster', new Schema({
  month: { type: String, required: true, unique: true }, // 'YYYY-MM'
  status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'DRAFT' },
}));

const entry = new Schema({
  rosterId: ref('Roster'),
  employeeId: ref('Employee'),
  date,
  status: {
    type: String,
    enum: ['WORK', 'WEEKLY_OFF', 'LEAVE', 'HOLIDAY', 'COMP_OFF', 'NO_DUTY'],
    required: true,
  },
  covers: [{ type: Schema.Types.ObjectId, ref: 'Process' }],
  locked: { type: Boolean, default: false }, // manual edit, kept on regenerate
  previous: { type: Schema.Types.Mixed }, // state before approved leave replaced it
});
entry.index({ rosterId: 1, employeeId: 1, date: 1 }, { unique: true });
export const RosterEntry = model('RosterEntry', entry);