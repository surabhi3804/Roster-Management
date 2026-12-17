import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './validate.js';
import { generate } from './generate.js';

const base = {
  brands: [{ _id: 'b1', name: 'Brand 01' }],
  holidays: [],
  leaves: [],
};
const person = (n, extra = {}) => ({ _id: `e${n}`, name: `P${n}`, preferredOff: 3, maxLoad: 1.5, ...extra });
const proc = (extra = {}) => ({ _id: 'p1', brandId: 'b1', type: 'CS', calendar: 'ALL_DAYS', minStaff: 1, load: 0.5, ...extra });
const link = (n, role = 'PRIMARY') => ({ employeeId: `e${n}`, processId: 'p1', role });

test('flags a coverage gap when the only owner is on leave', () => {
  const result = validate({
    ...base, dates: ['2027-01-18'], employees: [person(1)], processes: [proc()], assignments: [link(1)],
    leaves: [{ employeeId: 'e1', date: '2027-01-18', status: 'APPROVED' }],
    entries: [{ employeeId: 'e1', date: '2027-01-18', status: 'LEAVE', covers: [] }],
  });
  assert.equal(result.filter((c) => c.type === 'UNDERSTAFFED').length, 1);
});

test('suggestions skip people on weekly off', () => {
  const result = validate({
    ...base, dates: ['2027-01-18'], employees: [person(1), person(2), person(3)], processes: [proc()],
    assignments: [link(1), link(2, 'BACKUP'), link(3, 'BACKUP')],
    leaves: [{ employeeId: 'e1', date: '2027-01-18', status: 'APPROVED' }],
    entries: [
      { employeeId: 'e1', date: '2027-01-18', status: 'LEAVE', covers: [] },
      { employeeId: 'e2', date: '2027-01-18', status: 'WEEKLY_OFF', covers: [] },
      { employeeId: 'e3', date: '2027-01-18', status: 'WORK', covers: [] },
    ],
  });
  const names = result.find((c) => c.type === 'UNDERSTAFFED').suggestions.map((s) => s.name);
  assert.deepEqual(names, ['P3']);
});

test('owner of a Sunday-closed process has no duty on Sunday', () => {
  const { entries } = generate({
    ...base, dates: ['2027-01-17', '2027-01-18'], employees: [person(1)],
    processes: [proc({ calendar: 'SUNDAYS_HOLIDAYS_OFF' })], assignments: [link(1)],
  });
  assert.equal(entries[0].status, 'NO_DUTY');
  assert.equal(entries[1].status, 'WORK');
});

test('generator covers a process using a backup when the owner is off', () => {
  const dates = ['2027-01-20']; // Wednesday, the owner's preferred off
  const { entries, conflicts } = generate({
    ...base, dates, employees: [person(1), person(2, { preferredOff: 1 })], processes: [proc()],
    assignments: [link(1), link(2, 'BACKUP')],
  });
  assert.equal(entries.find((e) => e.employeeId === 'e1').status, 'WEEKLY_OFF');
  assert.deepEqual(entries.find((e) => e.employeeId === 'e2').covers, ['p1']);
  assert.equal(conflicts.filter((c) => c.severity === 'HARD').length, 0);
});