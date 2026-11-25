import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { formatDate, formatINR, toInputDate } from '../utils/format';

const PAYABLE = ['Sent', 'Partially Paid', 'Overdue'];

export default function InvoiceDetail() {
  const { id } = useParams();
  const { isOwner } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [inv, setInv] = useState(null);
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // record-payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [pay, setPay] = useState({ amount: '', date: toInputDate(new Date()), mode: 'UPI', reference: '' });
  const [payError, setPayError] = useState('');

  const load = useCallback(async () => {
    try {
      const [i, p] = await Promise.all([api.get(`/invoices/${id}`), api.get('/payments', { params: { invoice: id } })]);
      setInv(i.data.data);
      setPayments(p.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (confirmText, request, successText, after) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try {
      await request();
      toast.show(successText);
      after ? after() : load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  // The PDF endpoint needs the JWT header, so a plain <a href> would not work.
  // We fetch the file as a blob through Axios and trigger the download ourselves.
  const downloadPdf = async () => {
    setBusy(true);
    try {
      const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoiceNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.show('Could not download the PDF', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openPay = () => {
    setPay({ amount: String(inv.balanceDue), date: toInputDate(new Date()), mode: 'UPI', reference: '' }); // default: pay the full balance
    setPayError('');
    setPayOpen(true);
  };

  const submitPay = async (e) => {
    e.preventDefault();
    const amount = Number(pay.amount);
    if (!(amount > 0)) return setPayError('Enter an amount greater than 0');
    if (amount > inv.balanceDue + 0.001) return setPayError(`Amount cannot exceed the balance due (${formatINR(inv.balanceDue)})`);
    setBusy(true);
    try {
      await api.post('/payments', { invoiceId: id, amount, date: pay.date, mode: pay.mode, reference: pay.reference });
      toast.show('Payment recorded');
      setPayOpen(false);
      load();
    } catch (err) {
      setPayError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!inv) return <p className="muted">Loading invoice…</p>;

  const isDraft = inv.status === 'Draft';
  const canCancel = isOwner && inv.status !== 'Cancelled' && inv.amountPaid === 0;
  const canPay = isOwner && PAYABLE.includes(inv.status);

  return (
    <>
      <div className="page-header">
        <div>
          <h2 className="page-title">{inv.invoiceNumber} <StatusBadge status={inv.status} /></h2>
          <p className="muted">Issued {formatDate(inv.issueDate)} · Due {formatDate(inv.dueDate)}</p>
        </div>
        <div className="header-actions">
          <Link to="/invoices" className="btn btn-secondary">Back</Link>
          <button className="btn btn-secondary" disabled={busy} onClick={downloadPdf}>Download PDF</button>
          {canPay && <button className="btn btn-primary" onClick={openPay}>Record payment</button>}
          {isOwner && isDraft && <Link to={`/invoices/${inv._id}/edit`} className="btn btn-secondary">Edit</Link>}
          {isOwner && isDraft && <button className="btn btn-primary" disabled={busy} onClick={() => act('Mark as sent? It can no longer be edited.', () => api.post(`/invoices/${id}/send`), 'Marked as sent')}>Mark as sent</button>}
          {canCancel && <button className="btn btn-danger" disabled={busy} onClick={() => act('Cancel this invoice?', () => api.post(`/invoices/${id}/cancel`), 'Invoice cancelled')}>Cancel invoice</button>}
          {isOwner && isDraft && <button className="btn btn-danger" disabled={busy} onClick={() => act('Delete this draft?', () => api.delete(`/invoices/${id}`), 'Draft deleted', () => navigate('/invoices'))}>Delete</button>}
        </div>
      </div>

      <div className="card parties">
        <div><h4>From</h4><strong>{inv.seller?.name}</strong><p>{inv.seller?.address}</p><p>{inv.seller?.state}{inv.seller?.gstin && ` · GSTIN ${inv.seller.gstin}`}</p></div>
        <div><h4>Bill to</h4><strong>{inv.buyer?.name}</strong><p>{inv.buyer?.address}</p><p>{inv.buyer?.state}{inv.buyer?.gstin && ` · GSTIN ${inv.buyer.gstin}`}</p><p className="muted">{inv.buyer?.email}</p></div>
        <div><h4>Supply type</h4><strong>{inv.isInterState ? 'Inter-state (IGST)' : 'Intra-state (CGST + SGST)'}</strong></div>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr><th>#</th><th>Description</th><th>HSN/SAC</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Disc %</th><th className="num">Taxable</th><th className="num">GST</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            {inv.lineItems.map((l, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td><strong>{l.name}</strong><br /><small className="muted">{l.description}</small></td>
                <td>{l.hsnSac || '-'}</td>
                <td className="num">{l.quantity}</td>
                <td className="num">{formatINR(l.rate)}</td>
                <td className="num">{l.discountPercent}%</td>
                <td className="num">{formatINR(l.taxableValue)}</td>
                <td className="num">{l.gstRate}%</td>
                <td className="num">{formatINR(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="invoice-bottom">
        <div className="notes-box">{inv.notes && (<><h4>Notes</h4><p>{inv.notes}</p></>)}</div>
        <div className="card totals-card">
          <TotalRow label="Subtotal" value={inv.subtotal} />
          <TotalRow label="Discount" value={-inv.discountTotal} />
          <TotalRow label="Taxable value" value={inv.taxableTotal} />
          {inv.isInterState ? <TotalRow label="IGST" value={inv.igst} /> : (<><TotalRow label="CGST" value={inv.cgst} /><TotalRow label="SGST" value={inv.sgst} /></>)}
          <TotalRow label="Grand total" value={inv.grandTotal} bold />
          <TotalRow label="Paid" value={inv.amountPaid} />
          <TotalRow label="Balance due" value={inv.balanceDue} bold />
        </div>
      </div>

      <h3 className="section-title">Payments</h3>
      <div className="card">
        {payments.length === 0 ? <p className="muted">No payments recorded yet.</p> : (
          <table className="table">
            <thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id}><td>{formatDate(p.date)}</td><td>{p.mode}</td><td>{p.reference || '-'}</td><td className="num">{formatINR(p.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {payOpen && (
        <Modal title={`Record payment · balance ${formatINR(inv.balanceDue)}`} onClose={() => setPayOpen(false)}>
          <form onSubmit={submitPay} noValidate>
            {payError && <div className="alert alert-error">{payError}</div>}
            <div className="form-grid">
              <label>Amount (₹) *<input type="number" min="0" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></label>
              <label>Date *<input type="date" max={toInputDate(new Date())} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></label>
              <label>Mode *
                <select value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>
                  {['UPI', 'Cash', 'Bank', 'Cheque'].map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
              <label>Reference<input value={pay.reference} autoComplete="off" onChange={(e) => setPay({ ...pay, reference: e.target.value })} placeholder="UPI id, cheque no…" /></label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setPayOpen(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save payment'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

function TotalRow({ label, value, bold }) {
  return <div className={`total-row ${bold ? 'bold' : ''}`}><span>{label}</span><span>{formatINR(value)}</span></div>;
}