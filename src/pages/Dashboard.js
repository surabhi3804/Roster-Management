import { useEffect, useState } from 'react';
import { api } from '../api';
import { s } from './Dashboard.styles';

export default function Dashboard({ go }) {
  const [month, setMonth] = useState('2027-01');
  const [counts, setCounts] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [roster, setRoster] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all(['pods', 'employees', 'brands', 'processes', 'leaves'].map((p) => api(`/${p}`)))
      .then(([pods, emps, brands, processes, lv]) => {
        setCounts({ pods: pods.length, employees: emps.length, brands: brands.length, processes: processes.length });
        setEmployees(emps);
        setLeaves(lv);
      })
      .catch((err) => setMessage(err.message));
  }, []);

  useEffect(() => {
    api(`/rosters/${month}`).then(setRoster).catch(() => setRoster(null));
  }, [month]);

  if (!counts) return <div style={s.page}>{message || 'Loading…'}</div>;

  const conflicts = roster?.conflicts || [];
  const hard = conflicts.filter((c) => c.severity === 'HARD');
  const gaps = hard.filter((c) => c.type === 'UNDERSTAFFED');
  const soft = conflicts.length - hard.length;
  const pending = leaves.filter((l) => l.status === 'PENDING').sort((a, b) => a.date.localeCompare(b.date));
  const nameOf = (id) => employees.find((e) => e._id === id)?.name || 'Unknown';

  const stat = (value, label, bad) => (
    <div style={s.card}>
      <div style={bad ? s.numberBad : s.number}>{value}</div>
      <div style={s.label}>{label}</div>
    </div>
  );

  return (
    <div style={s.page}>
      <h2>Operations dashboard</h2>
      {message && <div style={s.message}>{message}</div>}

      <div style={s.cards}>
        {stat(counts.employees, 'Employees')}
        {stat(counts.brands, 'Brands')}
        {stat(counts.pods, 'Pods')}
        {stat(counts.processes, 'Processes')}
      </div>

      <div style={s.section}>
        <div style={s.row}>
          <h3 style={{ margin: 0 }}>Roster for</h3>
          <input type="month" style={s.input} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          <button style={s.button} onClick={() => go('roster')}>Open roster</button>
        </div>

        {!roster && <div style={s.note}>No roster has been generated for this month yet.</div>}
        {roster && (
          <div style={s.cards}>
            {stat(roster.roster.status === 'PUBLISHED' ? 'Published' : 'Draft', 'Roster status')}
            {stat(gaps.length, 'Coverage gaps', gaps.length > 0)}
            {stat(hard.length, 'Must-fix conflicts', hard.length > 0)}
            {stat(soft, 'Preference warnings')}
          </div>
        )}
      </div>

      <div style={s.split}>
        <div style={s.section}>
          <h3>Conflicts needing attention</h3>
          {roster && hard.length === 0 && <div style={s.impactOk}>No must-fix conflicts. This roster can be published.</div>}
          {hard.slice(0, 8).map((c, i) => (
            <div key={i} style={s.item}>{c.date}, {c.message}</div>
          ))}
          {hard.length > 8 && <div style={s.note}>and {hard.length - 8} more on the Roster page.</div>}
          {!roster && <div style={s.note}>Generate a roster to see conflicts.</div>}
        </div>

        <div style={s.section}>
          <h3>Pending leave requests ({pending.length})</h3>
          {pending.length === 0 && <div style={s.note}>Nothing waiting for approval.</div>}
          {pending.slice(0, 8).map((l) => (
            <div key={l._id} style={s.pending}>{nameOf(l.employeeId)}, {l.date}</div>
          ))}
          {pending.length > 0 && <button style={{ ...s.button, marginTop: 8 }} onClick={() => go('availability')}>Review leaves</button>}
        </div>
      </div>
    </div>
  );
}