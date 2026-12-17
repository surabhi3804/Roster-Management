import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { s, colors } from './Roster.styles';

const SHORT = { WORK: 'W', WEEKLY_OFF: 'O', LEAVE: 'L', COMP_OFF: 'C', HOLIDAY: 'H', NO_DUTY: 'N' };

export default function Roster() {
  const [month, setMonth] = useState('2027-01');
  const [team, setTeam] = useState(null);
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState({ pod: '', brand: '', type: '', name: '' });
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const [pods, employees, brands, processes, assignments] = await Promise.all(
        ['pods', 'employees', 'brands', 'processes', 'assignments'].map((p) => api(`/${p}`))
      );
      setTeam({ pods, employees, brands, processes, assignments });
      setData(await api(`/rosters/${month}`));
      setMessage('');
    } catch (err) {
      setData(null);
      setMessage(err.message);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    setMessage('Working…');
    try {
      await action();
      setEdit(null);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  if (!team) return <div style={s.page}>{message || 'Loading…'}</div>;

  const { pods, employees, brands, processes, assignments } = team;
  const [year, mon] = month.split('-').map(Number);
  const dates = Array.from({ length: new Date(year, mon, 0).getDate() },
    (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const entries = new Map((data?.entries || []).map((e) => [`${e.employeeId}|${e.date}`, e]));
  const conflicts = [...(data?.conflicts || [])].sort((a, b) => a.severity.localeCompare(b.severity));

  const label = (p) => `${brands.find((b) => b._id === p.brandId)?.name} ${p.type}`;
  const picked = processes.filter((p) =>
    (!filter.brand || p.brandId === filter.brand) && (!filter.type || p.type === filter.type));
  const pickedIds = new Set(picked.map((p) => p._id));
  const rows = employees.filter((e) =>
    (!filter.pod || e.podId === filter.pod) &&
    e.name.toLowerCase().includes(filter.name.toLowerCase()) &&
    ((!filter.brand && !filter.type) ||
      assignments.some((a) => a.employeeId === e._id && pickedIds.has(a.processId))));

  const podOf = (id) => pods.find((p) => p._id === id);
  const leadName = employees.find((e) => e._id === podOf(filter.pod)?.leadId)?.name;
  const viewLabel = filter.name && rows.length === 1 ? `Employee view: ${rows[0].name}`
    : filter.brand ? `Brand view: ${brands.find((b) => b._id === filter.brand)?.name}${filter.type ? `, ${filter.type}` : ''}`
    : filter.type ? `Process view: ${filter.type} across all brands`
    : filter.pod ? `Pod view: ${podOf(filter.pod)?.name}${leadName ? `, led by ${leadName}` : ''}`
    : 'Company-wide view: all pods';

  const exportCsv = () => {
    const table = [['Employee', 'Pod', ...dates],
      ...rows.map((emp) => [emp.name, podOf(emp.podId)?.name || '',
        ...dates.map((d) => entries.get(`${emp._id}|${d}`)?.status || '')])];
    const csv = table.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `roster-${month}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const assign = (gap, person) => run(() => {
    const current = entries.get(`${person.employeeId}|${gap.date}`);
    return api(`/rosters/${month}/entries`, 'PUT', {
      employeeId: person.employeeId, date: gap.date, status: 'WORK',
      covers: [...(current?.covers || []), gap.processId],
    });
  });

  const select = (key, all, options) => (
    <select style={s.input} value={filter[key]} onChange={(e) => setFilter({ ...filter, [key]: e.target.value })}>
      <option value="">{all}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  const dayHeader = (title) => (
    <thead><tr>
      <th style={s.corner}>{title}</th>
      {dates.map((d) => <th key={d} style={s.head}>{Number(d.slice(8))}</th>)}
    </tr></thead>
  );

  return (
    <div style={s.page}>
      <h2>Team roster {data && `(${data.roster.status.toLowerCase()})`}</h2>
      <div style={s.bar}>
        <input type="month" style={s.input} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <button style={s.button} onClick={() => run(() => api(`/rosters/${month}/generate`, 'POST'))}>Generate roster</button>
        <button style={s.button} onClick={() => run(() => api(`/rosters/${month}/publish`, 'POST'))}>Publish roster</button>
        <button style={s.button} disabled={!data} onClick={exportCsv}>Export CSV</button>
        {select('pod', 'All pods', pods.map((p) => [p._id, p.name]))}
        {select('brand', 'All brands', brands.map((b) => [b._id, b.name]))}
        {select('type', 'All processes', [...new Set(processes.map((p) => p.type))].map((t) => [t, t]))}
        <input style={s.input} placeholder="Search employee" value={filter.name}
          onChange={(e) => setFilter({ ...filter, name: e.target.value })} />
      </div>
      {message && <div style={s.message}>{message}</div>}
      <p><b>{viewLabel}</b> ({rows.length} employees)</p>
      <p>W working, O weekly off, L leave, C comp-off, H holiday, N no duty (all their processes are closed)</p>

      <div style={s.scroll}>
        <table style={s.table}>
          {dayHeader('Employee')}
          <tbody>
            {rows.map((emp) => (
              <tr key={emp._id}>
                <td style={s.name}>{emp.name}{pods.some((p) => p.leadId === emp._id) ? ' (lead)' : ''}</td>
                {dates.map((date) => {
                  const e = entries.get(`${emp._id}|${date}`);
                  return (
                    <td key={date} style={{ ...s.cell, background: colors[e?.status], cursor: 'pointer' }}
                      onClick={() => data && setEdit({ employeeId: emp._id, date, status: e?.status || 'WORK', covers: e?.covers || [] })}>
                      {SHORT[e?.status]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && (
        <div style={s.panel}>
          <b>{employees.find((e) => e._id === edit.employeeId)?.name}, {edit.date} </b>
          <select style={s.input} value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
            {Object.keys(SHORT).map((k) => <option key={k} value={k}>{k.replace('_', ' ').toLowerCase()}</option>)}
          </select>
          {edit.status === 'WORK' && assignments.filter((a) => a.employeeId === edit.employeeId).map((a) => (
            <label key={a._id} style={{ display: 'inline-block', margin: 6 }}>
              <input type="checkbox" checked={edit.covers.includes(a.processId)}
                onChange={(e) => setEdit({ ...edit, covers: e.target.checked
                  ? [...edit.covers, a.processId] : edit.covers.filter((c) => c !== a.processId) })} />
              {label(processes.find((p) => p._id === a.processId))}
            </label>
          ))}
          <button style={s.button} onClick={() => run(() => api(`/rosters/${month}/entries`, 'PUT', edit))}>Save change</button>
        </div>
      )}

      {data && (filter.brand || filter.type) && (
        <div style={{ ...s.scroll, marginTop: 16 }}>
          <table style={s.table}>
            {dayHeader('People per process')}
            <tbody>
              {picked.map((p) => (
                <tr key={p._id}>
                  <td style={s.name}>{label(p)}</td>
                  {dates.map((date) => {
                    const count = data.entries.filter((e) => e.date === date && e.covers.includes(p._id)).length;
                    const gap = conflicts.some((c) => c.processId === p._id && c.date === date);
                    return <td key={date} style={{ ...s.cell, background: gap ? colors.GAP : count ? colors.OK : colors.WEEKLY_OFF }}>{count}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <div style={s.panel}>
          <h3>Weekly-off summary</h3>
          <div style={{ ...s.scroll, maxHeight: 300 }}>
            <table style={s.table}>
              <thead>
                <tr>
                  {['Employee', 'Working days', 'Weekly offs', 'Weekend offs', 'Leave / comp-off'].map((h) => (
                    <th key={h} style={s.head}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((emp) => {
                  const mine = data.entries.filter((e) => e.employeeId === emp._id);
                  const count = (status) => mine.filter((e) => e.status === status).length;
                  const weekend = mine.filter((e) => e.status === 'WEEKLY_OFF'
                    && [0, 6].includes(new Date(`${e.date}T00:00:00Z`).getUTCDay())).length;
                  return (
                    <tr key={emp._id}>
                      <td style={s.cell}>{emp.name}</td>
                      <td style={s.cell}>{count('WORK')}</td>
                      <td style={s.cell}>{count('WEEKLY_OFF')}</td>
                      <td style={s.cell}>{weekend}</td>
                      <td style={s.cell}>{count('LEAVE') + count('COMP_OFF')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 6, fontSize: 13 }}>
            Weekend offs show how evenly Saturday and Sunday offs are shared. It follows the filters above.
          </div>
        </div>
      )}

      <div style={s.panel}>
        <h3>Conflicts ({conflicts.length})</h3>
        {conflicts.map((c, i) => (
          <div key={i} style={{ padding: 6, marginBottom: 4, background: c.severity === 'HARD' ? colors.GAP : colors.LEAVE }}>
            {c.severity === 'HARD' ? 'Must fix' : 'Preference'}: {c.date}, {c.message}
            {c.suggestions?.map((p) => (
              <button key={p.employeeId} style={{ ...s.button, marginLeft: 8 }} onClick={() => assign(c, p)}>Assign {p.name}</button>
            ))}
            {c.suggestions?.length === 0 && ' (no one is available: change a leave or add a backup)'}
          </div>
        ))}
      </div>
    </div>
  );
}