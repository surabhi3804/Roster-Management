import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { s } from './Employees.styles';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Employees() {
  const [team, setTeam] = useState({ pods: [], employees: [], brands: [], processes: [], assignments: [] });
  const [filter, setFilter] = useState({ pod: '', name: '' });
  const [fresh, setFresh] = useState({ name: '', podId: '', preferredOff: 0 });
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [link, setLink] = useState({ processId: '', role: 'PRIMARY' });
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [pods, employees, brands, processes, assignments] = await Promise.all(
      ['pods', 'employees', 'brands', 'processes', 'assignments'].map((p) => api(`/${p}`))
    );
    setTeam({ pods, employees, brands, processes, assignments });
  }, []);

  useEffect(() => { load().catch((err) => setMessage(err.message)); }, [load]);

  const { pods, employees, brands, processes, assignments } = team;
  const podName = (id) => pods.find((p) => p._id === id)?.name || '';
  const isLead = (e) => pods.some((p) => p.leadId === e._id);
  const processLabel = (id) => {
    const p = processes.find((x) => x._id === id);
    return p ? `${brands.find((b) => b._id === p.brandId)?.name} ${p.type}` : 'Unknown';
  };
  const mine = assignments.filter((a) => a.employeeId === selected);
  const person = employees.find((e) => e._id === selected);

  const attempt = async (action) => {
    setMessage('');
    try {
      await action();
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const choose = (e) => {
    setSelected(e._id);
    setDraft({ name: e.name, podId: e.podId, maxLoad: e.maxLoad, preferredOff: e.preferredOff });
  };

  const addEmployee = () => attempt(async () => {
    if (!fresh.name.trim() || !fresh.podId) throw new Error('Enter a name and choose a pod');
    await api('/employees', 'POST', fresh);
    setFresh({ name: '', podId: fresh.podId, preferredOff: 0 });
  });

  const save = () => attempt(async () => {
    if (!draft.name.trim()) throw new Error('Name cannot be empty');
    await api(`/employees/${selected}`, 'PUT', { ...draft, maxLoad: Number(draft.maxLoad), preferredOff: Number(draft.preferredOff) });
  });

  const remove = () => attempt(async () => {
    if (!window.confirm(`Delete ${person.name}? Their assignments, leaves and roster days are removed too.`)) return;
    await api(`/employees/${selected}`, 'DELETE');
    setSelected(null);
    setDraft(null);
  });

  const makeLead = () => attempt(() => api(`/pods/${person.podId}`, 'PUT', { leadId: person._id }));

  const addLink = () => attempt(async () => {
    if (!link.processId) throw new Error('Choose a process');
    if (mine.some((a) => a.processId === link.processId)) throw new Error('Already assigned to that process');
    await api('/assignments', 'POST', { employeeId: selected, ...link });
  });

  const rows = employees.filter((e) =>
    (!filter.pod || e.podId === filter.pod) && e.name.toLowerCase().includes(filter.name.toLowerCase()));

  return (
    <div style={s.page}>
      <h2>Employees ({employees.length})</h2>
      {message && <div style={s.message}>{message}</div>}

      <div style={s.section}>
        <h3>Add employee</h3>
        <div style={s.row}>
          <input style={s.input} placeholder="Full name" value={fresh.name} onChange={(e) => setFresh({ ...fresh, name: e.target.value })} />
          <select style={s.input} value={fresh.podId} onChange={(e) => setFresh({ ...fresh, podId: e.target.value })}>
            <option value="">Choose pod</option>
            {pods.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
          <select style={s.input} value={fresh.preferredOff} onChange={(e) => setFresh({ ...fresh, preferredOff: Number(e.target.value) })}>
            {DAYS.map((d, i) => <option key={d} value={i}>Preferred off: {d}</option>)}
          </select>
          <button style={s.button} onClick={addEmployee}>Add employee</button>
        </div>
      </div>

      <div style={s.layout}>
        <div style={s.section}>
          <div style={s.row}>
            <select style={s.input} value={filter.pod} onChange={(e) => setFilter({ ...filter, pod: e.target.value })}>
              <option value="">All pods</option>
              {pods.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
            <input style={s.input} placeholder="Search employee" value={filter.name} onChange={(e) => setFilter({ ...filter, name: e.target.value })} />
          </div>
          <div style={{ ...s.list, maxHeight: 520 }}>
            <table style={s.table}>
              <thead><tr>{['Name', 'Pod', 'Processes'].map((h) => <th key={h} style={s.head}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e._id} style={{ ...s.clickable, ...(e._id === selected ? s.selected : {}) }} onClick={() => choose(e)}>
                    <td style={s.cell}>{e.name}{isLead(e) && <span style={s.badge}>Pod lead</span>}</td>
                    <td style={s.cell}>{podName(e.podId)}</td>
                    <td style={s.cell}>{assignments.filter((a) => a.employeeId === e._id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={s.section}>
          {!person && <div style={s.note}>Select an employee to edit their details and assignments.</div>}
          {person && draft && (
            <>
              <h3>{person.name}</h3>
              <div style={s.field}>
                <label style={s.label}>Name</label>
                <input style={s.input} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div style={s.row}>
                <div>
                  <label style={s.label}>Pod</label>
                  <select style={s.input} value={draft.podId} onChange={(e) => setDraft({ ...draft, podId: e.target.value })}>
                    {pods.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={s.label}>Preferred weekly off</label>
                  <select style={s.input} value={draft.preferredOff} onChange={(e) => setDraft({ ...draft, preferredOff: e.target.value })}>
                    {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label style={s.label}>Max daily load</label>
                  <input style={{ ...s.input, width: 70 }} type="number" step="0.1" min="0.5" value={draft.maxLoad} onChange={(e) => setDraft({ ...draft, maxLoad: e.target.value })} />
                </div>
              </div>
              <div style={s.row}>
                <button style={s.button} onClick={save}>Save changes</button>
                {!isLead(person) && <button style={s.button} onClick={makeLead}>Make pod lead</button>}
                <button style={s.danger} onClick={remove}>Delete employee</button>
              </div>

              <h3>Brands and processes</h3>
              {mine.length === 0 && <div style={s.note}>No assignments yet.</div>}
              {mine.map((a) => (
                <div key={a._id} style={s.row}>
                  <span>{processLabel(a.processId)}, {a.role === 'PRIMARY' ? 'primary' : 'backup'}</span>
                  <button style={s.danger} onClick={() => attempt(() => api(`/assignments/${a._id}`, 'DELETE'))}>Remove</button>
                </div>
              ))}
              <div style={s.row}>
                <select style={s.input} value={link.processId} onChange={(e) => setLink({ ...link, processId: e.target.value })}>
                  <option value="">Choose process</option>
                  {[...processes].sort((a, b) => processLabel(a._id).localeCompare(processLabel(b._id))).map((p) => (
                    <option key={p._id} value={p._id}>{processLabel(p._id)}</option>
                  ))}
                </select>
                <select style={s.input} value={link.role} onChange={(e) => setLink({ ...link, role: e.target.value })}>
                  <option value="PRIMARY">Primary</option>
                  <option value="BACKUP">Backup</option>
                </select>
                <button style={s.button} onClick={addLink}>Add assignment</button>
              </div>
              <div style={s.note}>Backup suggestions update straight away. Generate again to rebuild the roster with the new assignments.</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}