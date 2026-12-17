import { validate, isOperating, requiredStaff } from './validate.js';

const id = String;
const hardCount = (result) => result.conflicts.filter((c) => c.severity === 'HARD').length;

// Builds one month for a given weekly-off plan
function build(data, offs) {
  const { dates, employees, processes, assignments, leaves, holidays, locked = [] } = data;
  const holidaySet = new Set(holidays.map((h) => h.date));
  const leaveMap = new Map(
    leaves.filter((l) => l.status !== 'PENDING').map((l) => [`${id(l.employeeId)}|${l.date}`, l])
  );
  const lockedMap = new Map(locked.map((e) => [`${id(e.employeeId)}|${e.date}`, e]));
  const entries = [];
  const primaryOf = new Map(employees.map((e) => [id(e._id), new Set()]));
  for (const a of assignments) if (a.role === 'PRIMARY') primaryOf.get(id(a.employeeId))?.add(id(a.processId));

  for (const date of dates) {
    const day = new Map(); // employeeId -> entry
    const load = new Map();

    // Step 1: fixed statuses. Leave beats manual locks, locks beat the plan
    for (const emp of employees) {
      const empId = id(emp._id);
      const leave = leaveMap.get(`${empId}|${date}`);
      const lock = lockedMap.get(`${empId}|${date}`);
      let entry = { employeeId: empId, date, status: 'WORK', covers: [], locked: false };

      if (leave) entry.status = leave.type === 'COMP_OFF' ? 'COMP_OFF' : 'LEAVE';
      else if (lock) entry = { ...entry, status: lock.status, covers: (lock.covers || []).map(id), locked: true };
      else if (offs.get(empId).has(date)) entry.status = 'WEEKLY_OFF';

      day.set(empId, entry);
      load.set(empId, processes
        .filter((p) => entry.covers.includes(id(p._id)))
        .reduce((sum, p) => sum + p.load, 0));
    }

    const open = processes.filter((p) => isOperating(p, date, holidaySet));
    const team = (proc, role) =>
      assignments.filter((a) => id(a.processId) === id(proc._id) && a.role === role).map((a) => id(a.employeeId));
    const canTake = (empId, proc) => {
      const entry = day.get(empId);
      const emp = employees.find((e) => id(e._id) === empId);
      return entry.status === 'WORK' && !entry.locked && !entry.covers.includes(id(proc._id))
        && load.get(empId) + proc.load <= emp.maxLoad + 0.001;
    };
    const take = (empId, proc) => {
      day.get(empId).covers.push(id(proc._id));
      load.set(empId, load.get(empId) + proc.load);
    };

    // Step 2: every working primary owner covers their own processes
    for (const proc of open) {
      for (const empId of team(proc, 'PRIMARY')) if (canTake(empId, proc)) take(empId, proc);
    }

    // Step 3: fill shortages with backups, hardest process first
    const covered = (proc) => [...day.values()].filter((e) => e.covers.includes(id(proc._id))).length;
    const options = (proc) => team(proc, 'BACKUP').filter((empId) => canTake(empId, proc));
    const short = open
      .filter((p) => covered(p) < requiredStaff(p, date))
      .sort((a, b) => options(a).length - options(b).length);

    for (const proc of short) {
      const picks = options(proc).sort((a, b) => load.get(a) - load.get(b));
      for (const empId of picks) {
        if (covered(proc) >= requiredStaff(proc, date)) break;
        if (canTake(empId, proc)) take(empId, proc);
      }
    }

    // Idle people: a holiday, or no duty when all the processes they own are closed
    for (const [empId, entry] of day) {
      const idle = entry.status === 'WORK' && !entry.locked && !entry.covers.length;
      const owns = primaryOf.get(empId);
      if (idle && holidaySet.has(date)) entry.status = 'HOLIDAY';
      else if (idle && owns.size && !open.some((p) => owns.has(id(p._id)))) entry.status = 'NO_DUTY';
      entries.push(entry);
    }
  }

  return { entries, conflicts: validate({ ...data, entries }) };
}

export function generate(data) {
  const { dates, employees, assignments } = data;
  const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

  // Start with everyone off on their preferred day
  const offs = new Map(
    employees.map((e) => [id(e._id), new Set(dates.filter((d) => weekdayOf(d) === e.preferredOff))])
  );
  let best = build(data, offs);

  // Repair: move someone's weekly off earlier if that removes a hard conflict
  const repairOne = () => {
    for (const gap of best.conflicts.filter((c) => c.type === 'UNDERSTAFFED')) {
      const index = dates.indexOf(gap.date);
      const candidates = assignments
        .filter((a) => id(a.processId) === gap.processId)
        .map((a) => id(a.employeeId))
        .filter((empId) => offs.get(empId).has(gap.date));

      for (const empId of candidates) {
        const current = offs.get(empId);
        // Moving earlier never creates a longer working streak
        for (let start = index - 1; start >= Math.max(0, index - 6); start--) {
          const trial = new Set([
            ...[...current].filter((d) => d < dates[start]),
            ...dates.filter((_, k) => k >= start && (k - start) % 7 === 0),
          ]);
          offs.set(empId, trial);
          const result = build(data, offs);
          if (hardCount(result) < hardCount(best)) {
            best = result;
            return true;
          }
          offs.set(empId, current);
        }
      }
    }
    return false;
  };

  while (repairOne());
  return best;
}