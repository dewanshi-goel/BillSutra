import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../hooks/useToast';
import { formatINR, toInputDate } from '../utils/format';

// Indian financial year starts on 1 April.
const fyStart = () => { const n = new Date(); return new Date(n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1, 3, 1); };
const monthLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };

export default function GstReport() {
  const toast = useToast();
  const [from, setFrom] = useState(toInputDate(fyStart()));
  const [to, setTo] = useState(toInputDate(new Date()));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReport((await api.get('/reports/gst', { params: { from, to } })).data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [from, to]);
  useEffect(() => { load(); }, [load]);

  // The CSV endpoint needs the JWT header, so it is fetched as a blob like the PDF.
  const exportCsv = async () => {
    try {
      const res = await api.get('/reports/gst/csv', { params: { from, to }, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gst-report-${from}-to-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.show('Could not export the report', 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <h2 className="page-title">GST Report</h2>
        <button className="btn btn-primary" onClick={exportCsv} disabled={!report || report.rows.length === 0}>Export CSV</button>
      </div>

      <div className="card">
        <div className="toolbar">
          <label className="inline">From<input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="inline">To<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <p className="muted small">Includes issued invoices only (Sent, Partially Paid, Paid, Overdue). Drafts and cancelled invoices are excluded.</p>

        {error && <div className="alert alert-error">{error}</div>}
        {loading ? <p className="muted">Loading report…</p> : report.rows.length === 0 ? <p className="muted">No invoices in this period.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Month</th><th className="num">Invoices</th><th className="num">Taxable value</th><th className="num">CGST</th><th className="num">SGST</th><th className="num">IGST</th><th className="num">Total tax</th></tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.month}>
                    <td>{monthLabel(r.month)}</td><td className="num">{r.invoices}</td><td className="num">{formatINR(r.taxableValue)}</td>
                    <td className="num">{formatINR(r.cgst)}</td><td className="num">{formatINR(r.sgst)}</td><td className="num">{formatINR(r.igst)}</td><td className="num">{formatINR(r.totalTax)}</td>
                  </tr>
                ))}
                <tr className="total-line">
                  <td>Total</td><td className="num">{report.totals.invoices}</td><td className="num">{formatINR(report.totals.taxableValue)}</td>
                  <td className="num">{formatINR(report.totals.cgst)}</td><td className="num">{formatINR(report.totals.sgst)}</td><td className="num">{formatINR(report.totals.igst)}</td><td className="num">{formatINR(report.totals.totalTax)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}