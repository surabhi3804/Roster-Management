import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { s } from './Brands.styles';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TYPES = ['CS', 'ACC', 'RETENTION', 'NDR', 'OTHER'];
const CALENDARS = {
  ALL_DAYS: '365 days, holidays included',
  HOLIDAYS_OFF: 'Every day except public holidays',
  SUNDAYS_HOLIDAYS_OFF: 'Monday to Saturday, no holidays',
};

function AddStaff({ employees, onAdd }) {
  const [staff, setStaff] = useState({ employeeId: '', role: 'PRIMARY' });
  return (
    <div style={s.row}>
      <select style={s.input} value={staff.employeeId} onChange={(e) => setStaff({ ...staff, employeeId: e.target.value })}>
        <option value="">Choose employee</option>
        {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
      </select>
      <select style={s.input} value={staff.role} onChange={(e) => setStaff({ ...staff, role: e.target.value })}>
        <option value="PRIMARY">Primary</option>
        <option value="BACKUP">Backup</option>
      </select>
      <button style={s.button} onClick={() => onAdd(staff)}>Assign employee</button>
    </div>
  );
}

export default function Brands() {
  const [team, setTeam] = useState({ brands: [], processes: [], assignments: [], employees: [] });
  const [selected, setSelected] = useState(null);
  const [brandName, setBrandName] = useState('');
  const [fresh, setFresh] = useState({ type: 'CS', calendar: 'ALL_DAYS', minStaff: 1 });
  const [drafts, setDrafts] = useState({});
  const [override, setOverride] = useState({ day: 1, minStaff: 2 });
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [brands, processes, assignments, employees] = await Promise.all(
      ['brands', 'processes', 'assignments', 'employees'].map((p) => api(`/${p}`))
    );
    setTeam({ brands, processes, assignments, employees });
    setDrafts({});
  }, []);

  useEffect(() => { load().catch((err) => setMessage(err.message)); }, [load]);

  const { brands, processes, assignments, employees } = team;
  const brand = brands.find((b) => b._id === selected);
  const mine = processes.filter((p) => p.brandId === selected);
  const value = (p) => drafts[p._id] || p;
  const edit = (p, patch) => setDrafts({ ...drafts, [p._id]: { ...value(p), ...patch } });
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

  const addBrand = () => attempt(async () => {
    if (!brandName.trim()) throw new Error('Enter a brand name');
    const created = await api('/brands', 'POST', { name: brandName.trim() });
    setBrandName('');
    setSelected(created._id);
  });

  const removeBrand = () => attempt(async () => {
    if (!window.confirm(`Delete ${brand.name} and all its processes?`)) return;
    await api(`/brands/${selected}`, 'DELETE');
    setSelected(null);
  });

  const addProcess = () => attempt(() =>
    api('/processes', 'POST', { ...fresh, minStaff: Number(fresh.minStaff), brandId: selected, load: 0.25 }));

  const saveProcess = (p) => attempt(() => {
    const v = value(p);
    return api(`/processes/${p._id}`, 'PUT', {
      type: v.type, calendar: v.calendar, minStaff: Number(v.minStaff), load: Number(v.load),
      dayMinStaff: (v.dayMinStaff || []).map(({ day, minStaff }) => ({ day, minStaff })),
    });
  });

  const addOverride = (p) => {
    const rest = (value(p).dayMinStaff || []).filter((d) => d.day !== Number(override.day));
    edit(p, { dayMinStaff: [...rest, { day: Number(override.day), minStaff: Number(override.minStaff) }] });
  };

  return (
    <div style={s.page}>
      <h2>Brands and processes</h2>
      {message && <div style={s.message}>{message}</div>}
      <div style={s.layout}>
        <div style={s.section}>
          <div style={s.row}>
            <input style={s.input} placeholder="New brand name" value={brandName} onChange={(e) => setBrandName(e.target.value)} />
            <button style={s.button} onClick={addBrand}>Add brand</button>
          </div>
          <div style={{ ...s.list, maxHeight: 560 }}>
            <table style={s.table}>
              <thead><tr><th style={s.head}>Brand</th><th style={s.head}>Processes</th></tr></thead>
              <tbody>
                {brands.map((b) => (
                  <tr key={b._id} style={{ ...s.clickable, ...(b._id === selected ? s.selected : {}) }} onClick={() => setSelected(b._id)}>
                    <td style={s.cell}>{b.name}</td>
                    <td style={s.cell}>{processes.filter((p) => p.brandId === b._id).map((p) => p.type).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={s.section}>
          {!brand && <div style={s.note}>Select a brand to manage its processes and staff.</div>}
          {brand && (
            <>
              <div style={s.row}>
                <h3 style={{ margin: 0 }}>{brand.name}</h3>
                <button style={s.danger} onClick={removeBrand}>Delete brand</button>
              </div>

              {mine.map((p) => {
                const v = value(p);
                const staff = assignments.filter((a) => a.processId === p._id);
                return (
                  <div key={p._id} style={s.process}>
                    <div style={s.row}>
                      <select style={s.input} value={v.type} onChange={(e) => edit(p, { type: e.target.value })}>
                        {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <select style={s.input} value={v.calendar} onChange={(e) => edit(p, { calendar: e.target.value })}>
                        {Object.entries(CALENDARS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                      </select>
                    </div>
                    <div style={s.row}>
                      <label>Minimum staff <input style={s.small} type="number" min="1" value={v.minStaff} onChange={(e) => edit(p, { minStaff: e.target.value })} /></label>
                      <label>Workload <input style={s.small} type="number" step="0.05" min="0.05" value={v.load} onChange={(e) => edit(p, { load: e.target.value })} /></label>
                    </div>
                    <div style={s.note}>Workload is the share of one person's day this process takes (0.25 is a quarter).</div>
                    {(v.dayMinStaff || []).map((d) => (
                      <div key={d.day} style={s.row}>
                        <span>{DAYS[d.day]}s need {d.minStaff} staff</span>
                        <button style={s.danger} onClick={() => edit(p, { dayMinStaff: v.dayMinStaff.filter((x) => x.day !== d.day) })}>Remove</button>
                      </div>
                    ))}
                    <div style={s.row}>
                      <select style={s.input} value={override.day} onChange={(e) => setOverride({ ...override, day: e.target.value })}>
                        {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                      </select>
                      <input style={s.small} type="number" min="1" value={override.minStaff} onChange={(e) => setOverride({ ...override, minStaff: e.target.value })} />
                      <button style={s.button} onClick={() => addOverride(p)}>Set day requirement</button>
                    </div>
                    <div style={s.row}>
                      <button style={s.button} onClick={() => saveProcess(p)}>Save process</button>
                      <button style={s.danger} onClick={() => window.confirm(`Delete ${p.type}?`) && attempt(() => api(`/processes/${p._id}`, 'DELETE'))}>Delete process</button>
                    </div>

                    <b>Assigned staff</b>
                    {staff.length === 0 && <div style={s.note}>Nobody assigned yet.</div>}
                    {staff.map((a) => (
                      <div key={a._id} style={s.row}>
                        <span>{nameOf(a.employeeId)}, {a.role === 'PRIMARY' ? 'primary' : 'backup'}</span>
                        <button style={s.danger} onClick={() => attempt(() => api(`/assignments/${a._id}`, 'DELETE'))}>Remove</button>
                      </div>
                    ))}
                    <AddStaff employees={employees} onAdd={(x) => attempt(async () => {
                      if (!x.employeeId) throw new Error('Choose an employee');
                      if (staff.some((a) => a.employeeId === x.employeeId)) throw new Error('Already assigned to this process');
                      await api('/assignments', 'POST', { ...x, processId: p._id });
                    })} />
                  </div>
                );
              })}

              <h3>Add process</h3>
              <div style={s.row}>
                <select style={s.input} value={fresh.type} onChange={(e) => setFresh({ ...fresh, type: e.target.value })}>
                  {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select style={s.input} value={fresh.calendar} onChange={(e) => setFresh({ ...fresh, calendar: e.target.value })}>
                  {Object.entries(CALENDARS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                </select>
                <input style={s.small} type="number" min="1" value={fresh.minStaff} onChange={(e) => setFresh({ ...fresh, minStaff: e.target.value })} />
                <button style={s.button} onClick={addProcess}>Add process</button>
              </div>
              <div style={s.note}>Changes are checked against the existing roster straight away. Generate again to rebuild it with the new rules.</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}