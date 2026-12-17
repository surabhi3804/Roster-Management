import 'dotenv/config';
import mongoose from 'mongoose';
import {
  Pod, Employee, Brand, Process, Assignment,
  Leave, Holiday, Roster, RosterEntry,
} from './models.js';

const NAMES = [
  'Aarav', 'Diya', 'Rohan', 'Isha', 'Kabir', 'Meera', 'Arjun', 'Sara', 'Vihaan', 'Anaya',
  'Dev', 'Tara', 'Neil', 'Riya', 'Aditya', 'Naina', 'Yash', 'Pooja', 'Karan', 'Sneha',
  'Rahul', 'Priya', 'Aman', 'Kavya', 'Nikhil', 'Zoya', 'Varun', 'Aisha', 'Siddharth', 'Mira',
  'Harsh', 'Ira', 'Farhan', 'Nisha', 'Om', 'Lavanya',
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);

  // Safety check: never wipe another project's database
  if (mongoose.connection.name !== 'roster') {
    throw new Error(`Connected to "${mongoose.connection.name}". Add /roster to MONGO_URI.`);
  }

  const models = [Pod, Employee, Brand, Process, Assignment, Leave, Holiday, Roster, RosterEntry];
  await Promise.all(models.map((m) => m.deleteMany({})));
  await Promise.all(models.map((m) => m.init())); // build unique indexes

  const pods = await Pod.create(['Alpha', 'Bravo', 'Charlie', 'Delta'].map((n) => ({ name: `Pod ${n}` })));

  let next = 0;
  const addEmployee = (pod, preferredOff) =>
    Employee.create({ name: NAMES[next++], podId: pod._id, preferredOff });

  // One floater per pod: leads the pod and covers others
  const floaters = [];
  for (const [i, pod] of pods.entries()) {
    const lead = await addEmployee(pod, [2, 4, 6, 1][i]);
    await Pod.updateOne({ _id: pod._id }, { leadId: lead._id });
    floaters.push(lead);
  }

  const assign = (employee, proc, role = 'PRIMARY') =>
    Assignment.create({ employeeId: employee._id, processId: proc._id, role });

  // The pod's own floater and the next pod's floater can back up a process
  const addFloaterBackups = async (proc, podIndex) => {
    await assign(floaters[podIndex], proc, 'BACKUP');
    await assign(floaters[(podIndex + 1) % 4], proc, 'BACKUP');
  };

  const addBrand = (n) => Brand.create({ name: `Brand ${String(n).padStart(2, '0')}` });
  const addProcess = (brand, type, calendar, load, extra = {}) =>
    Process.create({ brandId: brand._id, type, calendar, load, ...extra });

  // 20 brands with one dedicated employee each
  const singles = [];
  for (let i = 0; i < 20; i++) {
    const podIndex = i % 4;
    const calendar = i < 8 ? 'ALL_DAYS' : i < 12 ? 'HOLIDAYS_OFF' : 'SUNDAYS_HOLIDAYS_OFF';
    const brand = await addBrand(i + 1);
    const preferredOff = calendar === 'SUNDAYS_HOLIDAYS_OFF' ? 0 : (i + 3) % 7;
    const employee = await addEmployee(pods[podIndex], preferredOff);
    singles.push(employee);

    for (const [type, load] of [['CS', 0.5], ['ACC', 0.25], ['NDR', 0.25]]) {
      // NDR takes Sundays off even when the rest of the brand does not
      const proc = await addProcess(brand, type, type === 'NDR' ? 'SUNDAYS_HOLIDAYS_OFF' : calendar, load);
      await assign(employee, proc);
      await addFloaterBackups(proc, podIndex);
    }
  }

  // 5 brands shared by 2-3 employees: [type, calendar, load, member indexes]
  const shared = [
    { size: 3, processes: [['CS', 'ALL_DAYS', 0.8, [0]], ['ACC', 'HOLIDAYS_OFF', 0.5, [1]], ['NDR', 'SUNDAYS_HOLIDAYS_OFF', 0.5, [2]]] },
    { size: 3, processes: [['CS', 'ALL_DAYS', 0.6, [0, 1]], ['RETENTION', 'SUNDAYS_HOLIDAYS_OFF', 0.6, [2]]] },
    { size: 2, processes: [['CS', 'ALL_DAYS', 0.6, [0, 1]], ['ACC', 'HOLIDAYS_OFF', 0.4, [1]]] },
    { size: 2, processes: [['CS', 'ALL_DAYS', 0.8, [0]], ['NDR', 'SUNDAYS_HOLIDAYS_OFF', 0.6, [1]]] },
    { size: 2, processes: [['CS', 'HOLIDAYS_OFF', 0.8, [0]], ['ACC', 'HOLIDAYS_OFF', 0.6, [1]]] },
  ];

  for (const [i, config] of shared.entries()) {
    const podIndex = i % 4;
    const brand = await addBrand(21 + i);
    const members = [];
    for (let j = 0; j < config.size; j++) {
      members.push(await addEmployee(pods[podIndex], j + 1));
    }

    for (const [type, calendar, load, primary] of config.processes) {
      // Brand 22 needs two people on CS every Monday
      const extra = i === 1 && type === 'CS' ? { dayMinStaff: [{ day: 1, minStaff: 2 }] } : {};
      const proc = await addProcess(brand, type, calendar, load, extra);
      for (const [j, member] of members.entries()) {
        await assign(member, proc, primary.includes(j) ? 'PRIMARY' : 'BACKUP');
      }
      await addFloaterBackups(proc, podIndex);
    }
  }

  await Holiday.create([
    { date: '2026-12-25', name: 'Christmas' },
    { date: '2027-01-26', name: 'Republic Day' },
  ]);

  await Leave.create([
    { employeeId: singles[4]._id, date: '2027-01-12', type: 'PLANNED' },
    { employeeId: singles[9]._id, date: '2027-01-15', type: 'COMP_OFF' },
    // Demo gap: Brand 01's owner and every floater are away on the same day
    ...[singles[0], ...floaters].map((e) => ({ employeeId: e._id, date: '2027-01-20', type: 'PLANNED' })),
  ]);

  for (const m of models.slice(0, 7)) {
    console.log(`${m.modelName}: ${await m.countDocuments()}`);
  }
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());