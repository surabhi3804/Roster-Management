import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { s } from './Pods.styles';

export default function Pods() {
  const [pods, setPods] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [name, setName] = useState('');
  const [drafts, setDrafts] = useState({});
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [p, e] = await Promise.all([api('/pods'), api('/employees')]);
    setPods(p);
    setEmployees(e);
    setDrafts({});
  }, []);

  useEffect(() => { load().catch((err) => setMessage(err.message)); }, [load]);

  const attempt = async (action) => {
    setMessage('');
    try {
      await action();
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const value = (pod) => drafts[pod._id] || { name: pod.name, leadId: pod.leadId || '' };
  const edit = (pod, patch) => setDrafts({ ...drafts, [pod._id]: { ...value(pod), ...patch } });

  const add = () => attempt(async () => {
    if (!name.trim()) throw new Error('Enter a pod name');
    await api('/pods', 'POST', { name: name.trim() });
    setName('');
  });

  const save = (pod) => attempt(() => {
    const v = value(pod);
    if (!v.name.trim()) throw new Error('Pod name cannot be empty');
    return api(`/pods/${pod._id}`, 'PUT', { name: v.name.trim(), leadId: v.leadId || null });
  });

  const remove = (pod, count) => attempt(async () => {
    if (count > 0) throw new Error(`${pod.name} still has ${count} employees. Move them to another pod first.`);
    if (window.confirm(`Delete ${pod.name}?`)) await api(`/pods/${pod._id}`, 'DELETE');
  });

  return (
    <div style={s.page}>
      <h2>Pods ({pods.length})</h2>
      {message && <div style={s.message}>{message}</div>}

      <div style={s.section}>
        <h3>Add pod</h3>
        <div style={s.row}>
          <input style={s.wide} placeholder="Pod name" value={name} onChange={(e) => setName(e.target.value)} />
          <button style={s.button} onClick={add}>Add pod</button>
        </div>
        <div style={s.note}>Add employees to a pod from the Employees page.</div>
      </div>

      <div style={s.section}>
        <table style={s.table}>
          <thead>
            <tr>{['Pod', 'Pod lead', 'Employees', 'Members', ''].map((h) => <th key={h} style={s.head}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {pods.map((pod) => {
              const v = value(pod);
              const members = employees.filter((e) => e.podId === pod._id);
              return (
                <tr key={pod._id}>
                  <td style={s.cell}>
                    <input style={s.wide} value={v.name} onChange={(e) => edit(pod, { name: e.target.value })} />
                  </td>
                  <td style={s.cell}>
                    <select style={s.input} value={v.leadId} onChange={(e) => edit(pod, { leadId: e.target.value })}>
                      <option value="">No lead</option>
                      {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
                    </select>
                  </td>
                  <td style={s.cell}>{members.length}</td>
                  <td style={s.members}>{members.map((m) => m.name).join(', ')}</td>
                  <td style={s.cell}>
                    <button style={{ ...s.button, marginRight: 6 }} onClick={() => save(pod)}>Save</button>
                    <button style={s.danger} onClick={() => remove(pod, members.length)}>Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}