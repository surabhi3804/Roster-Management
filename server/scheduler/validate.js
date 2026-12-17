// Pure functions: no database calls, so they are easy to test and reuse

export const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday

export function isOperating(proc, date, holidays) {
  if (proc.calendar === 'ALL_DAYS') return true;
  if (holidays.has(date)) return false;
  return !(proc.calendar === 'SUNDAYS_HOLIDAYS_OFF' && weekday(date) === 0);
}

export function requiredStaff(proc, date) {
  const override = proc.dayMinStaff?.find((d) => d.day === weekday(date));
  return override ? override.minStaff : proc.minStaff;
}

export function validate({ dates, employees, brands, processes, assignments, leaves, holidays, entries }) {
  const conflicts = [];
  const id = String;
  const holidaySet = new Set(holidays.map((h) => h.date));
  const brandName = new Map(brands.map((b) => [id(b._id), b.name]));
  const procById = new Map(processes.map((p) => [id(p._id), p]));
  const assigned = new Set(assignments.map((a) => `${id(a.employeeId)}|${id(a.processId)}`));
  const onLeave = new Set(
    leaves.filter((l) => l.status !== 'PENDING').map((l) => `${id(l.employeeId)}|${l.date}`)
  );
  const entryMap = new Map(entries.map((e) => [`${id(e.employeeId)}|${e.date}`, e]));
  const coverage = new Map(); // "processId|date" -> number of people
  const loads = new Map(); // "employeeId|date" -> total load

  const add = (severity, type, message, extra) => conflicts.push({ severity, type, message, ...extra });

  // 1. Check each employee's month
  for (const emp of employees) {
    const empId = id(emp._id);
    let streak = 0;

    for (const date of dates) {
      const key = `${empId}|${date}`;
      const entry = entryMap.get(key);
      const working = entry?.status === 'WORK';
      const info = { date, employeeId: empId };

      streak = working ? streak + 1 : 0;
      if (streak === 7) add('HARD', 'NO_WEEKLY_OFF', `${emp.name} works 7 days in a row`, info);
      if (!working) continue;

      if (onLeave.has(key)) add('HARD', 'LEAVE_CLASH', `${emp.name} is rostered during approved leave`, info);
      if (weekday(date) === emp.preferredOff) {
        add('SOFT', 'PREFERENCE', `${emp.name} is working on their preferred weekly off`, info);
      }

      let load = 0;
      for (const procId of (entry.covers || []).map(id)) {
        const proc = procById.get(procId);
        if (!proc || !assigned.has(`${empId}|${procId}`)) {
          add('HARD', 'NOT_ASSIGNED', `${emp.name} covers a process they are not assigned to`, info);
          continue;
        }
        load += proc.load;
        if (!onLeave.has(key)) {
          const slot = `${procId}|${date}`;
          coverage.set(slot, (coverage.get(slot) || 0) + 1);
        }
      }
      loads.set(key, load);
      // small margin for decimal rounding
      if (load > emp.maxLoad + 0.001) {
        add('HARD', 'OVERLOAD', `${emp.name} has ${load.toFixed(2)} load (limit ${emp.maxLoad})`, info);
      }
    }
  }

  // 2. Check coverage for every process on every operating day
  for (const proc of processes) {
    const procId = id(proc._id);
    for (const date of dates) {
      if (!isOperating(proc, date, holidaySet)) continue;
      const need = requiredStaff(proc, date);
      const have = coverage.get(`${procId}|${date}`) || 0;
      if (have >= need) continue;

      // Who could fill the gap: assigned, not on leave, with spare capacity
      const suggestions = employees
        .filter((e) => {
          const key = `${id(e._id)}|${date}`;
          const entry = entryMap.get(key);
          return (
            assigned.has(`${id(e._id)}|${procId}`) &&
            entry?.status === 'WORK' &&
            !onLeave.has(key) &&
            !entry?.covers?.map(id).includes(procId) &&
            (loads.get(key) || 0) + proc.load <= e.maxLoad + 0.001
          );
        })
        .map((e) => ({
          employeeId: id(e._id),
          name: e.name,
          alreadyWorking: entryMap.get(`${id(e._id)}|${date}`)?.status === 'WORK',
        }))
        .sort((a, b) => b.alreadyWorking - a.alreadyWorking);

      add('HARD', 'UNDERSTAFFED', `${brandName.get(id(proc.brandId))} ${proc.type}: ${have}/${need} staff`, {
        date,
        processId: procId,
        suggestions,
      });
    }
  }

  return conflicts;
}