import 'dotenv/config';
import mongoose from 'mongoose';
import { Employee, Brand, Process, Assignment, Leave, Holiday } from './models.js';
import { generate } from './scheduler/generate.js';

const month = process.argv[2] || '2027-01';
const [year, mon] = month.split('-').map(Number);
const dates = Array.from(
  { length: new Date(Date.UTC(year, mon, 0)).getUTCDate() },
  (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`
);

await mongoose.connect(process.env.MONGO_URI);
const [employees, brands, processes, assignments, leaves, holidays] = await Promise.all(
  [Employee, Brand, Process, Assignment, Leave, Holiday].map((m) => m.find().lean())
);

const { entries, conflicts } = generate({ dates, employees, brands, processes, assignments, leaves, holidays });
const hard = conflicts.filter((c) => c.severity === 'HARD');

console.log(`Entries: ${entries.length}`);
console.log(`Hard conflicts: ${hard.length}, soft: ${conflicts.length - hard.length}`);
for (const c of hard.slice(0, 15)) console.log(c.date, c.message);

await mongoose.disconnect();