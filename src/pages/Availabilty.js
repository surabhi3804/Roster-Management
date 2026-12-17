import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { s } from './Availability.styles';

const TYPES = { PLANNED: 'Planned leave', COMP_OFF: 'Comp-off', UNAVAILABLE: 'Unavailable' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Availability() {
  const [employees, setEmployees] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [leave, setLeave] = useState({ employeeId: '', date: '', type: 'PLANNED', status: 'APPROVED' });
  const [holiday, setHoliday] = useState({ date: '', name: '' });
  const [impact, setImpact] = useState(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [e, l, h] = await Promise.all(['employees', 'leaves', 'holidays'].map((p) => api(`/${p}`)));
    setEmployees(e);
    setLeaves(l.sort((a, b) => a.date.localeCompare(b.date)));
    setHolidays(h.sort((a, b) => a.date.localeCompare(b.date)));
  }, []);

  useEffect(() => { load().catch((err) => setMessage(err.message)); }, [load]);

  const nameOf = (id) => employees.find((e) => e._id === id)?.name || 'Unknown';

  const attempt = async (action) => {
    setMessage('');
    try {
      await action();
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  // Shows what a leave change did to an existing roster
  const showImpact = async (date, affected = []) => {
    try {
      const { conflicts } = await api(`/rosters/${date.slice(0, 7)}`);
      setImpact({ date, affected, gaps: conflicts.filter((c) => c.severity === 'HARD' && c.date === date) });
    } catch {
      setImpact({ date, affected, gaps: null });
    }
  };

  const addLeave = () => attempt(async () => {
    if (!leave.employeeId || !leave.date) throw new Error('Choose an employee and a date');
    // Ask before replacing a manual assignment
    const send = async (extra = {}) => (await api('/leaves', 'POST', { ...leave, ...extra })).affected;
    let affected;
    try {
      affected = await send();
    } catch (err) {
      if (!err.needsConfirmation || !window.confirm(`${err.message} Continue?`)) throw err;
      affected = await send({ confirm: true });
    }
    await showImpact(leave.date, affected);
  });

  const approve = (item) => attempt(async () => {
    let result;
    try {
      result = await api(`/leaves/${item._id}`, 'PUT', {});
    } catch (err) {
      if (!err.needsConfirmation || !window.confirm(`${err.message} Continue?`)) throw err;
      result = await api(`/leaves/${item._id}`, 'PUT', { confirm: true });
    }
    await showImpact(item.date, result.affected);
  });

  const cancelLeave = (item) => attempt(async () => {
    await api(`/leaves/${item._id}`, 'DELETE');
    await showImpact(item.date);
  });

  const addHoliday = () => attempt(async () => {
    if (!holiday.date || !holiday.name) throw new Error('Enter a date and a holiday name');
    await api('/holidays', 'POST', holiday);
    setHoliday({ date: '', name: '' });
  });

  return (
    <div style={s.page}>
      <h2>Availability</h2>
      {message && <div style={s.message}>{message}</div>}

      <div style={s.section}>
        <h3>Add leave or comp-off</h3>
        <div style={s.row}>
          <select style={s.input} value={leave.employeeId} onChange={(e) => setLeave({ ...leave, employeeId: e.target.value })}>
            <option value="">Choose employee</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
          </select>
          <input type="date" style={s.input} value={leave.date} onChange={(e) => setLeave({ ...leave, date: e.target.value })} />
          <select style={s.input} value={leave.type} onChange={(e) => setLeave({ ...leave, type: e.target.value })}>
            {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select style={s.input} value={leave.status} onChange={(e) => setLeave({ ...leave, status: e.target.value })}>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending</option>
          </select>
          <button style={s.button} onClick={addLeave}>Add leave</button>
        </div>
        <div style={s.note}>Approved leave updates an existing roster for that day. Pending leave is ignored until approved.</div>

        {impact && (
          <div style={impact.gaps?.length ? s.impactBad : s.impactOk}>
            {impact.affected?.length > 0 && <div>On {impact.date} this person was covering: {impact.affected.join(', ')}.</div>}
            {impact.gaps === null && `No roster exists for ${impact.date.slice(0, 7)} yet, so nothing changed.`}
            {impact.gaps?.length === 0 && `Roster checked for ${impact.date}: coverage is still complete.`}
            {impact.gaps?.map((g, i) => (
              <div key={i}>
                Coverage gap on {g.date}: {g.message}. Open the Roster page to assign a replacement
                {g.suggestions?.length ? ` (${g.suggestions.map((p) => p.name).join(', ')} can cover).` : ' (nobody is free to cover).'}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={s.section}>
        <h3>Leaves ({leaves.length})</h3>
        <div style={s.list}>
          <table style={s.table}>
            <thead><tr>{['Employee', 'Date', 'Type', 'Status', ''].map((h) => <th key={h} style={s.head}>{h}</th>)}</tr></thead>
            <tbody>
              {leaves.map((l) => (
                <tr key={l._id}>
                  <td style={s.cell}>{nameOf(l.employeeId)}</td>
                  <td style={s.cell}>{l.date}</td>
                  <td style={s.cell}>{TYPES[l.type]}</td>
                  <td style={s.cell}>{l.status === 'APPROVED' ? 'Approved' : 'Pending'}</td>
                  <td style={s.cell}>
                    {l.status === 'PENDING' && <button style={{ ...s.button, marginRight: 6 }} onClick={() => approve(l)}>Approve</button>}
                    <button style={s.danger} onClick={() => cancelLeave(l)}>Cancel leave</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={s.section}>
        <h3>Public holidays</h3>
        <div style={s.row}>
          <input type="date" style={s.input} value={holiday.date} onChange={(e) => setHoliday({ ...holiday, date: e.target.value })} />
          <input style={s.input} placeholder="Diwali" value={holiday.name} onChange={(e) => setHoliday({ ...holiday, name: e.target.value })} />
          <button style={s.button} onClick={addHoliday}>Add holiday</button>
        </div>
        {holidays.map((h) => (
          <div key={h._id} style={s.row}>
            <span>{h.date}, {h.name}</span>
            <button style={s.danger} onClick={() => attempt(() => api(`/holidays/${h._id}`, 'DELETE'))}>Remove holiday</button>
          </div>
        ))}
        <div style={s.note}>Holiday changes are checked against the existing roster straight away. Generate again to rebuild it.</div>
      </div>

      <div style={s.section}>
        <h3>Preferred weekly off</h3>
        <div style={s.note}>A preference, not a rule: coverage always comes first. Applies the next time you generate a roster.</div>
        <div style={s.list}>
          <table style={s.table}>
            <tbody>
              {employees.map((e) => (
                <tr key={e._id}>
                  <td style={s.cell}>{e.name}</td>
                  <td style={s.cell}>
                    <select style={s.input} value={e.preferredOff}
                      onChange={(ev) => attempt(() => api(`/employees/${e._id}`, 'PUT', { preferredOff: Number(ev.target.value) }))}>
                      {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}