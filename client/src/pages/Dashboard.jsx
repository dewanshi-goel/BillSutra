import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatINR } from '../utils/format';

// Same colours as the status tags in the tables, so a status reads the same everywhere.
const STATUS_COLORS = {
  Draft: '#9AA5B5', Sent: '#2A5FA8', 'Partially Paid': '#C98A12', Paid: '#1E7F57', Overdue: '#C2352B', Cancelled: '#C9D0DA',
};
const INK = '#13213C';
const BRASS = '#E3A92B';
const compact = (v) => (v >= 100000 ? `${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v);

export default function Dashboard() {
  const { user, isOwner } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    try {
      setData((await api.get('/dashboard')).data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Runs the same job as the daily scheduler, for this owner's invoices only.
  const runOverdueCheck = async () => {
    setRunning(true);
    try {
      const r = (await api.post('/jobs/overdue')).data.data;
      const reminders = r.remindersSent + r.remindersLogged;
      toast.show(`${r.markedOverdue} invoice(s) marked overdue. ${reminders} reminder(s) ${r.remindersSent ? 'sent' : 'prepared (e-mail not configured)'}.`);
      load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setRunning(false);
    }
  };

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!data) return <p className="muted">Loading dashboard…</p>;

  const pieData = data.statusDistribution.map((s) => ({ name: s.status, value: s.count }));
  const totalInvoices = pieData.reduce((n, s) => n + s.value, 0);
  const lastMonth = data.monthlyRevenue.length - 1;

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="page-sub">{user.business?.name || user.name}</p>
        </div>
        {isOwner && <button className="btn btn-secondary" disabled={running} onClick={runOverdueCheck}>{running ? 'Checking…' : 'Run overdue check'}</button>}
      </div>

      <div className="dash-top">
        <section className="card statement">
          <h3 className="panel-title">Receivables</h3>
          <p className="panel-sub">All issued invoices. Drafts and cancelled invoices are left out.</p>
          <div className="st-row"><span>Billed</span><span className="amt">{formatINR(data.revenue)}</span></div>
          <div className="st-row"><span>Less: payments received</span><span className="amt">{formatINR(data.collected)}</span></div>
          <div className="st-row result"><span>Outstanding</span><span className="amt">{formatINR(data.outstanding)}</span></div>
        </section>

        <section className={`card overdue-block ${data.overdueCount ? 'has' : 'clear'}`}>
          <h3 className="panel-title">Past due date</h3>
          {data.overdueCount ? (
            <>
              <p className="overdue-count">{data.overdueCount}</p>
              <p className="panel-sub">{data.overdueCount === 1 ? 'invoice is' : 'invoices are'} unpaid after the due date. Follow up with these clients first.</p>
              <Link to="/invoices" className="btn btn-secondary btn-sm">Open invoices</Link>
            </>
          ) : (
            <>
              <p className="overdue-count">0</p>
              <p className="panel-sub">Nothing is overdue. Every issued invoice is within its due date or paid.</p>
            </>
          )}
        </section>
      </div>

      <div className="chart-grid">
        <section className="card">
          <h3 className="panel-title">Billed per month</h3>
          <p className="panel-sub">Last six months. The current month is highlighted.</p>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyRevenue} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#E3E7ED" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#BCC4CF' }} tick={{ fill: '#5F6B7D', fontSize: 12 }} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={48} tick={{ fill: '#5F6B7D', fontSize: 12 }} />
                <Tooltip formatter={(v) => formatINR(v)} cursor={{ fill: 'rgba(19,33,60,.05)' }} contentStyle={{ borderRadius: 3, border: '1px solid #BCC4CF', fontSize: 13 }} />
                <Bar dataKey="total" name="Billed" radius={[2, 2, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                  {data.monthlyRevenue.map((m, i) => <Cell key={m.month} fill={i === lastMonth ? BRASS : INK} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <h3 className="panel-title">Invoices by status</h3>
          <p className="panel-sub">{totalInvoices} invoice{totalInvoices === 1 ? '' : 's'} in total.</p>
          {pieData.length === 0 ? <p className="muted">No invoices yet. Create your first one from the Invoices page.</p> : (
            <div className="donut-wrap">
              <div className="donut-box">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} isAnimationActive={false} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={1} stroke="#fff" strokeWidth={2}>
                      {pieData.map((s) => <Cell key={s.name} fill={STATUS_COLORS[s.name]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 3, border: '1px solid #BCC4CF', fontSize: 13 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="legend-list">
                {pieData.map((s) => (
                  <li key={s.name}><i style={{ background: STATUS_COLORS[s.name] }} /><span>{s.name}</span><b>{s.value}</b></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <div className="chart-grid even">
        <section className="card">
          <h3 className="panel-title">Top clients</h3>
          <p className="panel-sub">By amount billed.</p>
          {data.topClients.length === 0 ? <p className="muted">No sales yet. Clients appear here once you send invoices.</p> : (
            <table className="table">
              <thead><tr><th>Client</th><th className="num">Invoices</th><th className="num">Billed</th></tr></thead>
              <tbody>{data.topClients.map((c) => <tr key={c.clientId}><td>{c.name}</td><td className="num">{c.invoices}</td><td className="num">{formatINR(c.total)}</td></tr>)}</tbody>
            </table>
          )}
        </section>

        <section className="card">
          <h3 className="panel-title">Recent invoices</h3>
          <p className="panel-sub">The five most recently created.</p>
          {data.recentInvoices.length === 0 ? <p className="muted">No invoices yet.</p> : (
            <table className="table">
              <thead><tr><th>Invoice</th><th>Client</th><th className="num">Total</th><th>Status</th></tr></thead>
              <tbody>
                {data.recentInvoices.map((i) => (
                  <tr key={i._id}>
                    <td><Link to={`/invoices/${i._id}`}>{i.invoiceNumber}</Link><br /><small className="muted">{formatDate(i.issueDate)}</small></td>
                    <td>{i.buyer?.name}</td>
                    <td className="num">{formatINR(i.grandTotal)}</td>
                    <td><StatusBadge status={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
