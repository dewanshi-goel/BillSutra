import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatINR } from '../utils/format';

const STATUS_COLORS = {
  Draft: '#9ca3af', Sent: '#3b82f6', 'Partially Paid': '#f59e0b', Paid: '#22c55e', Overdue: '#ef4444', Cancelled: '#d1d5db',
};
const compact = (v) => (v >= 100000 ? `${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v); // axis labels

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

  // Manually triggers the same job the daily cron runs. Useful for the demo.
  const runOverdueCheck = async () => {
    setRunning(true);
    try {
      const r = (await api.post('/jobs/overdue')).data.data;
      const reminders = r.remindersSent + r.remindersLogged;
      toast.show(`${r.markedOverdue} invoice(s) marked overdue, ${reminders} reminder(s) ${r.remindersSent ? 'sent' : 'prepared (email not configured)'}`);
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

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="muted">{user.business?.name || user.name}</p>
        </div>
        {isOwner && <button className="btn btn-secondary" disabled={running} onClick={runOverdueCheck}>{running ? 'Checking…' : 'Run overdue check'}</button>}
      </div>

      <div className="stat-grid">
        <Stat label="Total revenue" value={formatINR(data.revenue)} hint="Billed on sent invoices" />
        <Stat label="Collected" value={formatINR(data.collected)} hint="Payments received" tone="good" />
        <Stat label="Outstanding" value={formatINR(data.outstanding)} hint="Still to be received" tone="warn" />
        <Stat label="Overdue invoices" value={data.overdueCount} hint="Past due date, unpaid" tone={data.overdueCount ? 'bad' : 'good'} />
      </div>

      <div className="chart-grid">
        <div className="card">
          <h3 className="card-title">Monthly revenue</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={48} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="total" name="Revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Invoice status</h3>
          <div className="chart-box">
            {pieData.length === 0 ? <p className="muted">No invoices yet.</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                    {pieData.map((s) => <Cell key={s.name} fill={STATUS_COLORS[s.name]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="chart-grid">
        <div className="card">
          <h3 className="card-title">Top 5 clients</h3>
          {data.topClients.length === 0 ? <p className="muted">No sales yet.</p> : (
            <table className="table">
              <thead><tr><th>Client</th><th className="num">Invoices</th><th className="num">Billed</th></tr></thead>
              <tbody>{data.topClients.map((c) => <tr key={c.clientId}><td>{c.name}</td><td className="num">{c.invoices}</td><td className="num">{formatINR(c.total)}</td></tr>)}</tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Recent invoices</h3>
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
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, hint, tone }) {
  return (
    <div className={`card stat ${tone || ''}`}>
      <span className="muted">{label}</span>
      <strong>{value}</strong>
      <small className="muted">{hint}</small>
    </div>
  );
}