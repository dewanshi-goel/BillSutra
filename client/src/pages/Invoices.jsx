import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatINR } from '../utils/format';

const STATUSES = ['Draft', 'Sent', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled'];

export default function Invoices() {
  const { isOwner } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/invoices', {
        params: { page, limit: 10, q: debouncedSearch || undefined, status: status || undefined },
      });
      setInvoices(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="page-header">
        <h2 className="page-title">Invoices</h2>
        {isOwner && <Link to="/invoices/new" className="btn btn-primary">+ New invoice</Link>}
      </div>

      <div className="card">
        <div className="toolbar">
          <input className="search-input" placeholder="Search invoice number or client…" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? <p className="muted">Loading invoices…</p> : invoices.length === 0 ? (
          <p className="muted">{debouncedSearch || status ? 'No invoices match your filters.' : 'No invoices yet.'}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Invoice</th><th>Client</th><th>Issued</th><th>Due</th><th className="num">Total</th><th className="num">Balance</th><th>Status</th></tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv._id} className="clickable" onClick={() => navigate(`/invoices/${inv._id}`)}>
                    <td><strong>{inv.invoiceNumber}</strong></td>
                    <td>{inv.buyer?.name}</td>
                    <td>{formatDate(inv.issueDate)}</td>
                    <td>{formatDate(inv.dueDate)}</td>
                    <td className="num">{formatINR(inv.grandTotal)}</td>
                    <td className="num">{formatINR(inv.balanceDue)}</td>
                    <td><StatusBadge status={inv.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onChange={setPage} />
      </div>
    </>
  );
}