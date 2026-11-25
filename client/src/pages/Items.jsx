import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { GST_RATES } from '../utils/constants';

const EMPTY = { name: '', description: '', hsnSac: '', price: '', gstRate: '18' };
const LIMIT = 10;
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export default function Items() {
  const { isOwner } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/items', { params: { page, limit: LIMIT, q: debouncedSearch || undefined } });
      setItems(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const onSearch = (e) => { setSearch(e.target.value); setPage(1); };
  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setModalOpen(true); };
  const openEdit = (it) => {
    setEditing(it);
    setForm({ name: it.name, description: it.description || '', hsnSac: it.hsnSac, price: String(it.price), gstRate: String(it.gstRate) });
    setErrors({});
    setModalOpen(true);
  };
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!/^\d{4,8}$/.test(form.hsnSac)) e.hsnSac = 'HSN/SAC must be 4 to 8 digits';
    if (form.price === '' || Number(form.price) < 0 || Number.isNaN(Number(form.price))) e.price = 'Enter a valid price';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = { ...form, price: Number(form.price), gstRate: Number(form.gstRate) };
    try {
      if (editing) await api.put(`/items/${editing._id}`, payload);
      else await api.post('/items', payload);
      toast.show(editing ? 'Item updated' : 'Item added');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (it) => {
    if (!window.confirm(`Delete item "${it.name}"? Existing invoices are not affected.`)) return;
    try {
      await api.delete(`/items/${it._id}`);
      toast.show('Item deleted');
      if (items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <h2 className="page-title">Items &amp; Services</h2>
        {isOwner && <button className="btn btn-primary" onClick={openAdd}>+ Add item</button>}
      </div>

      <div className="card">
        <div className="toolbar">
          <input className="search-input" placeholder="Search by name or HSN/SAC…" value={search} onChange={onSearch} />
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <p className="muted">Loading items…</p>
        ) : items.length === 0 ? (
          <p className="muted">{debouncedSearch ? 'No items match your search.' : 'No items yet.'}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>HSN/SAC</th><th>Price</th><th>GST</th>{isOwner && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it._id}>
                    <td><strong>{it.name}</strong><br /><small className="muted">{it.description}</small></td>
                    <td>{it.hsnSac}</td>
                    <td>{rupees(it.price)}</td>
                    <td><span className="badge">{it.gstRate}%</span></td>
                    {isOwner && (
                      <td className="actions">
                        <button className="btn btn-sm btn-secondary" onClick={() => openEdit(it)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => onDelete(it)}>Delete</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onChange={setPage} />
      </div>

      {modalOpen && (
        <Modal title={editing ? 'Edit item' : 'Add item'} onClose={() => setModalOpen(false)}>
          <form onSubmit={onSubmit} noValidate>
            <div className="form-grid">
              <label>Name *
                <input name="name" value={form.name} onChange={onChange} />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </label>
              <label>HSN/SAC code *
                <input name="hsnSac" value={form.hsnSac} onChange={onChange} maxLength={8} placeholder="e.g. 998314" />
                {errors.hsnSac && <span className="field-error">{errors.hsnSac}</span>}
              </label>
              <label>Default price (₹) *
                <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={onChange} />
                {errors.price && <span className="field-error">{errors.price}</span>}
              </label>
              <label>GST rate *
                <select name="gstRate" value={form.gstRate} onChange={onChange}>
                  {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
                </select>
              </label>
              <label className="span-2">Description<textarea name="description" rows="2" value={form.description} onChange={onChange} /></label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}