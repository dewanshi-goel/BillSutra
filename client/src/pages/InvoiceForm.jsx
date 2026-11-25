import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { GST_RATES } from '../utils/constants';
import { calculateInvoice } from '../utils/gst';
import { formatINR, toInputDate } from '../utils/format';

const blankLine = () => ({ name: '', description: '', hsnSac: '', quantity: '1', rate: '', discountPercent: '0', gstRate: '18' });

export default function InvoiceForm() {
  const { id } = useParams(); // present only on /invoices/:id/edit
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [clientId, setClientId] = useState('');
  const [issueDate, setIssueDate] = useState(toInputDate(new Date()));
  const [dueDate, setDueDate] = useState(toInputDate(new Date(Date.now() + 15 * 86400000))); // default: 15 days
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([blankLine()]);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [c, i] = await Promise.all([
          api.get('/clients', { params: { limit: 100 } }),
          api.get('/items', { params: { limit: 100 } }),
        ]);
        setClients(c.data.data);
        setCatalog(i.data.data);

        if (isEdit) {
          const inv = (await api.get(`/invoices/${id}`)).data.data;
          if (inv.status !== 'Draft') {
            toast.show('Only draft invoices can be edited', 'error');
            return navigate(`/invoices/${id}`, { replace: true });
          }
          setInvoiceNumber(inv.invoiceNumber);
          setClientId(inv.client);
          setIssueDate(inv.issueDate.slice(0, 10));
          setDueDate(inv.dueDate.slice(0, 10));
          setNotes(inv.notes || '');
          setLines(inv.lineItems.map((l) => ({
            name: l.name, description: l.description || '', hsnSac: l.hsnSac || '',
            quantity: String(l.quantity), rate: String(l.rate),
            discountPercent: String(l.discountPercent), gstRate: String(l.gstRate),
          })));
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const selectedClient = clients.find((c) => c._id === clientId);
  const sellerState = user.business?.state;

  // Live preview. useMemo recalculates only when the inputs change.
  const preview = useMemo(() => calculateInvoice(
    lines.map((l) => ({
      quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0,
      discountPercent: Number(l.discountPercent) || 0, gstRate: Number(l.gstRate),
    })),
    sellerState,
    selectedClient?.state || sellerState, // no client chosen yet -> assume same state
  ), [lines, selectedClient, sellerState]);

  const updateLine = (i, patch) => setLines(lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const addLine = () => setLines([...lines, blankLine()]);
  const removeLine = (i) => setLines(lines.filter((_, idx) => idx !== i));

  // Picking from the catalog COPIES values into the line. They stay editable and are frozen on save.
  const pickCatalog = (i, itemId) => {
    const it = catalog.find((x) => x._id === itemId);
    if (it) updateLine(i, { name: it.name, description: it.description || '', hsnSac: it.hsnSac, rate: String(it.price), gstRate: String(it.gstRate) });
  };

  const validate = () => {
    if (!clientId) return 'Select a client';
    if (!issueDate || !dueDate) return 'Issue and due dates are required';
    if (dueDate < issueDate) return 'Due date cannot be before issue date';
    for (const [i, l] of lines.entries()) {
      if (!l.name.trim()) return `Line ${i + 1}: name is required`;
      if (!(Number(l.quantity) > 0)) return `Line ${i + 1}: quantity must be greater than 0`;
      if (l.rate === '' || Number(l.rate) < 0) return `Line ${i + 1}: enter a valid rate`;
      const d = Number(l.discountPercent);
      if (d < 0 || d > 100) return `Line ${i + 1}: discount must be 0 to 100`;
    }
    return '';
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;

    const payload = {
      clientId, issueDate, dueDate, notes,
      lineItems: lines.map((l) => ({
        name: l.name, description: l.description, hsnSac: l.hsnSac,
        quantity: Number(l.quantity), rate: Number(l.rate),
        discountPercent: Number(l.discountPercent) || 0, gstRate: Number(l.gstRate),
      })),
    };
    setSaving(true);
    try {
      const res = isEdit ? await api.put(`/invoices/${id}`, payload) : await api.post('/invoices', payload);
      toast.show(isEdit ? 'Invoice updated' : `Invoice ${res.data.data.invoiceNumber} created`);
      navigate(`/invoices/${res.data.data._id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="muted">Loading…</p>;

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="page-header">
        <h2 className="page-title">{isEdit ? `Edit ${invoiceNumber}` : 'New invoice'}</h2>
        <Link to="/invoices" className="btn btn-secondary">Cancel</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!sellerState && <div className="alert alert-error">Set your business state in <Link to="/profile">Profile</Link> first. It decides CGST/SGST vs IGST.</div>}

      <div className="card form-grid">
        <label>Client *
          <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">Select client…</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.state})</option>)}
          </select>
        </label>
        <div className="supply-box">
          <span className="muted">Supply type</span>
          <strong>{selectedClient ? (preview.isInterState ? 'Inter-state → IGST' : 'Intra-state → CGST + SGST') : '-'}</strong>
          {selectedClient && <small className="muted">{sellerState} → {selectedClient.state}</small>}
        </div>
        <label>Issue date *<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></label>
        <label>Due date *<input type="date" value={dueDate} min={issueDate} onChange={(e) => setDueDate(e.target.value)} /></label>
      </div>

      <h3 className="section-title">Line items</h3>
      {lines.map((l, i) => (
        <div className="card line-card" key={i}>
          <div className="line-grid">
            <label className="line-name">Item
              <input value={l.name} autoComplete="off" onChange={(e) => updateLine(i, { name: e.target.value })} placeholder="Name of item or service" />
            </label>
            <label>From catalog
              <select value="" onChange={(e) => pickCatalog(i, e.target.value)}>
                <option value="">Pick…</option>
                {catalog.map((it) => <option key={it._id} value={it._id}>{it.name}</option>)}
              </select>
            </label>
            <label>HSN/SAC<input value={l.hsnSac} autoComplete="off" onChange={(e) => updateLine(i, { hsnSac: e.target.value })} maxLength={8} /></label>
            <label>Qty<input type="number" min="0" step="any" value={l.quantity} onChange={(e) => updateLine(i, { quantity: e.target.value })} /></label>
            <label>Rate (₹)<input type="number" min="0" step="0.01" value={l.rate} onChange={(e) => updateLine(i, { rate: e.target.value })} /></label>
            <label>Disc %<input type="number" min="0" max="100" step="any" value={l.discountPercent} onChange={(e) => updateLine(i, { discountPercent: e.target.value })} /></label>
            <label>GST %
              <select value={l.gstRate} onChange={(e) => updateLine(i, { gstRate: e.target.value })}>
                {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </label>
            <div className="line-total">
              <span className="muted">Line total</span>
              <strong>{formatINR(preview.lineItems[i]?.lineTotal)}</strong>
            </div>
          </div>
          {lines.length > 1 && <button type="button" className="btn btn-sm btn-danger" onClick={() => removeLine(i)}>Remove line</button>}
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={addLine}>+ Add line</button>

      <div className="invoice-bottom">
        <label className="notes-box">Notes<textarea rows="4" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Payment terms, bank details, thank-you note…" /></label>
        <div className="card totals-card">
          <Row label="Subtotal" value={preview.subtotal} />
          <Row label="Discount" value={-preview.discountTotal} />
          <Row label="Taxable value" value={preview.taxableTotal} />
          {preview.isInterState
            ? <Row label="IGST" value={preview.igst} />
            : (<><Row label="CGST" value={preview.cgst} /><Row label="SGST" value={preview.sgst} /></>)}
          <Row label="Grand total" value={preview.grandTotal} bold />
          <p className="muted small">Preview only. The server recalculates when you save.</p>
        </div>
      </div>

      <div className="form-actions">
        <button className="btn btn-primary" disabled={saving || !sellerState}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create draft'}</button>
      </div>
    </form>
  );
}

function Row({ label, value, bold }) {
  return <div className={`total-row ${bold ? 'bold' : ''}`}><span>{label}</span><span>{formatINR(value)}</span></div>;
}