import { Router } from 'express';
import {
  Pod, Employee, Brand, Process, Assignment,
  Leave, Holiday, Roster, RosterEntry,
} from '../models.js';
import { generate } from '../scheduler/generate.js';
import { validate, isOperating, weekday } from '../scheduler/validate.js';

const router = Router();

// Sends errors back as JSON instead of crashing the server
const handle = (fn) => (req, res) =>
  fn(req, res).catch((err) => res.status(400).json({ error: err.message }));

const monthDates = (month) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Month must be YYYY-MM');
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
};

const loadData = async (month) => {
  const dates = monthDates(month);
  const [employees, brands, processes, assignments, leaves, holidays] = await Promise.all(
    [Employee, Brand, Process, Assignment, Leave, Holiday].map((m) => m.find().lean())
  );
  return { dates, employees, brands, processes, assignments, leaves, holidays };
};

const getRoster = async (month) => {
  const roster = await Roster.findOne({ month });
  if (!roster) throw new Error('Generate the roster for this month first');
  return roster;
};

const check = async (month, roster) => {
  const data = await loadData(month);
  const entries = await RosterEntry.find({ rosterId: roster._id }).lean();
  return { entries, conflicts: validate({ ...data, entries }) };
};

// ---- Roster ----

router.post('/rosters/:month/generate', handle(async (req, res) => {
  const { month } = req.params;
  const data = await loadData(month);
  const roster = await Roster.findOneAndUpdate(
    { month }, { status: 'DRAFT' }, { upsert: true, new: true }
  );
  const locked = await RosterEntry.find({ rosterId: roster._id, locked: true }).lean();
  const { entries, conflicts } = generate({ ...data, locked });

  await RosterEntry.deleteMany({ rosterId: roster._id });
  await RosterEntry.insertMany(entries.map((e) => ({ ...e, rosterId: roster._id })));
  res.json({ entries: entries.length, conflicts });
}));

router.get('/rosters/:month', handle(async (req, res) => {
  const roster = await getRoster(req.params.month);
  const result = await check(req.params.month, roster);
  // A published roster that no longer passes goes back to draft
  if (roster.status === 'PUBLISHED' && result.conflicts.some((c) => c.severity === 'HARD')) {
    roster.status = 'DRAFT';
    await roster.save();
  }
  res.json({ roster, ...result });
}));

// Manual edit of one person's day
router.put('/rosters/:month/entries', handle(async (req, res) => {
  const roster = await getRoster(req.params.month);
  const { employeeId, date, status, covers = [] } = req.body;
  if (!monthDates(req.params.month).includes(date)) throw new Error('Date is outside this month');

  await RosterEntry.findOneAndUpdate(
    { rosterId: roster._id, employeeId, date },
    { status, covers: status === 'WORK' ? covers : [], locked: true },
    { upsert: true, runValidators: true }
  );
  await Roster.updateOne({ _id: roster._id }, { status: 'DRAFT' });
  res.json(await check(req.params.month, roster));
}));

router.post('/rosters/:month/publish', handle(async (req, res) => {
  const roster = await getRoster(req.params.month);
  const { conflicts } = await check(req.params.month, roster);
  const hard = conflicts.filter((c) => c.severity === 'HARD');
  if (hard.length) {
    return res.status(409).json({ error: `${hard.length} hard conflicts must be fixed first` });
  }
  roster.status = 'PUBLISHED';
  await roster.save();
  res.json(roster);
}));

// ---- Leave changes update the existing roster, without regenerating ----

const applyLeave = async (leave, status) => {
  const roster = await Roster.findOne({ month: leave.date.slice(0, 7) });
  if (!roster) return;
  const entry = await RosterEntry.findOne({ rosterId: roster._id, employeeId: leave.employeeId, date: leave.date });
  if (!entry) return;
  // Remember what was there so cancelling the leave can bring it back
  if (!['LEAVE', 'COMP_OFF'].includes(entry.status)) {
    entry.previous = { status: entry.status, covers: [...entry.covers], locked: entry.locked };
  }
  entry.status = status;
  entry.covers = [];
  entry.locked = false;
  await entry.save();
  await Roster.updateOne({ _id: roster._id }, { status: 'DRAFT' });
};

// What was this person doing on that day, and was it set by hand?
const affectedBy = async (employeeId, date) => {
  const roster = await Roster.findOne({ month: date.slice(0, 7) });
  const entry = roster && await RosterEntry.findOne({ rosterId: roster._id, employeeId, date }).lean();
  if (!entry) return { locked: false, labels: [] };
  const procs = await Process.find({ _id: { $in: entry.covers } }).lean();
  const brands = await Brand.find({ _id: { $in: procs.map((p) => p.brandId) } }).lean();
  const labels = procs.map((p) => `${brands.find((b) => String(b._id) === String(p.brandId))?.name} ${p.type}`);
  return { locked: entry.locked, labels };
};

const approveLeave = async (leave, confirm) => {
  const info = await affectedBy(leave.employeeId, leave.date);
  if (info.locked && !confirm) {
    const err = new Error('This day has a manual assignment. Approved leave will replace it.');
    err.needsConfirmation = true;
    throw err;
  }
  return info;
};

const withConfirmation = (fn) => (req, res) =>
  fn(req, res).catch((err) =>
    res.status(err.needsConfirmation ? 409 : 400).json({ error: err.message, needsConfirmation: !!err.needsConfirmation }));

router.post('/leaves', withConfirmation(async (req, res) => {
  const { confirm, ...body } = req.body;
  let info = { labels: [] };
  if ((body.status || 'APPROVED') === 'APPROVED') info = await approveLeave(body, confirm);
  const leave = await Leave.create(body);
  if (leave.status === 'APPROVED') await applyLeave(leave, leave.type === 'COMP_OFF' ? 'COMP_OFF' : 'LEAVE');
  res.status(201).json({ leave, affected: info.labels });
}));

router.put('/leaves/:id', withConfirmation(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new Error('Leave not found');
  const info = await approveLeave(leave, req.body.confirm);
  leave.status = 'APPROVED';
  await leave.save();
  await applyLeave(leave, leave.type === 'COMP_OFF' ? 'COMP_OFF' : 'LEAVE');
  res.json({ leave, affected: info.labels });
}));

// Cancelled leave: put the day back as the plan would have had it
const restoreDay = async (leave) => {
  const roster = await Roster.findOne({ month: leave.date.slice(0, 7) });
  const emp = await Employee.findById(leave.employeeId).lean();
  if (!roster || !emp) return;

  // Another approved leave on the same day keeps the person away
  if (await Leave.exists({ employeeId: emp._id, date: leave.date, status: 'APPROVED' })) return;

  // A manual decision made before the leave is restored as it was
  const saved = await RosterEntry.findOne({ rosterId: roster._id, employeeId: emp._id, date: leave.date });
  if (saved?.previous?.locked) {
    saved.status = saved.previous.status;
    saved.covers = saved.previous.covers;
    saved.locked = true;
    saved.previous = undefined;
    await saved.save();
    await Roster.updateOne({ _id: roster._id }, { status: 'DRAFT' });
    return;
  }

  const [holidays, owned] = await Promise.all([
    Holiday.find().lean(),
    Assignment.find({ employeeId: emp._id, role: 'PRIMARY' }).lean(),
  ]);
  const holidaySet = new Set(holidays.map((h) => h.date));
  const procs = await Process.find({ _id: { $in: owned.map((a) => a.processId) } }).lean();

  let status = 'WORK';
  let covers = [];
  if (weekday(leave.date) === emp.preferredOff) {
    status = 'WEEKLY_OFF';
  } else {
    covers = procs.filter((p) => isOperating(p, leave.date, holidaySet)).map((p) => p._id);
    if (!covers.length && holidaySet.has(leave.date)) status = 'HOLIDAY';
  }
  await RosterEntry.updateOne(
    { rosterId: roster._id, employeeId: emp._id, date: leave.date },
    { $set: { status, covers, locked: false }, $unset: { previous: 1 } }
  );
  await Roster.updateOne({ _id: roster._id }, { status: 'DRAFT' });
};

router.delete('/leaves/:id', handle(async (req, res) => {
  const leave = await Leave.findByIdAndDelete(req.params.id);
  if (leave) await restoreDay(leave);
  res.json({ ok: true });
}));

// ---- Add, edit, delete for everything else ----

// Remove deleted processes from roster days and send those rosters back to draft
const dropFromRosters = async (ids) => {
  const rosterIds = await RosterEntry.find({ covers: { $in: ids } }).distinct('rosterId');
  await RosterEntry.updateMany({ covers: { $in: ids } }, { $pull: { covers: { $in: ids } } });
  await Roster.updateMany({ _id: { $in: rosterIds } }, { status: 'DRAFT' });
};

const cascade = {
  employees: async (id) => {
    await Promise.all([Assignment, Leave, RosterEntry].map((m) => m.deleteMany({ employeeId: id })));
  },
  brands: async (id) => {
    const ids = await Process.find({ brandId: id }).distinct('_id');
    await Assignment.deleteMany({ processId: { $in: ids } });
    await dropFromRosters(ids);
    await Process.deleteMany({ brandId: id });
  },
  processes: async (id) => {
    await Assignment.deleteMany({ processId: id });
    await dropFromRosters([id]);
  },
  pods: async (id) => {
    if (await Employee.exists({ podId: id })) throw new Error('Move this pod’s employees first');
  },
};

const resources = {
  pods: Pod, employees: Employee, brands: Brand, processes: Process,
  assignments: Assignment, leaves: Leave, holidays: Holiday,
};

for (const [path, Model] of Object.entries(resources)) {
  router.get(`/${path}`, handle(async (req, res) => res.json(await Model.find().lean())));
  if (path === 'leaves') continue; // handled above

  router.post(`/${path}`, handle(async (req, res) => {
    res.status(201).json(await Model.create(req.body));
  }));
  router.put(`/${path}/:id`, handle(async (req, res) => {
    res.json(await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }));
  }));
  router.delete(`/${path}/:id`, handle(async (req, res) => {
    await cascade[path]?.(req.params.id);
    await Model.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  }));
}

export default router;