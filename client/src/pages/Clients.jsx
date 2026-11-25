import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useDebounce } from '../hooks/useDebounce';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { STATES, GSTIN_REGEX } from '../utils/constants';

const EMPTY = { name: '', email: '', phone: '', gstin: '', address: '', state: '' };
const LIMIT = 10;

export default function Clients() {
  const { isOwner } = useAuth();
  const toast = useToast();

  // list state
  const [clients, setClients] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // modal/form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // the client being edited, or null for "add"
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/clients', { params: { page, limit: LIMIT, q: debouncedSearch || undefined } });
      setClients(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const onSearch = (e) => { setSearch(e.target.value); setPage(1); }; // new search starts at page 1

  const openAdd = () => { setEditing(null); setForm(EMPTY); setErrors({}); setModalOpen(true); };
  const openEdit = (c) => {
    setEditing(c);
    setForm({ name: c.name, email: c.email, phone: c.phone || '', gstin: c.gstin || '', address: c.address || '', state: c.state });
    setErrors({});
    setModalOpen(true);
  };

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) e.phone = 'Enter a valid 10-digit mobile number';
    if (form.gstin && !GSTIN_REGEX.test(form.gstin.toUpperCase())) e.gstin = 'Invalid GSTIN format';
    if (!form.state) e.state = 'Select a state';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      if (editing) await api.put(`/clients/${editing._id}`, form);
      else await api.post('/clients', form);
      toast.show(editing ? 'Client updated' : 'Client added');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (c) => {
    if (!window.confirm(`Delete client "${c.name}"?`)) return;
    try {
      await api.delete(`/clients/${c._id}`);
      toast.show('Client deleted');
      // If we deleted the last row on a later page, step back one page.
      if (clients.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    }
  };

  const field = (name, label, props = {}) => (
    <label>
      {label}
      <input name={name} value={form[name]} onChange={onChange} {...props} />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </label>
  );

  return (
    <>
      <div className="page-header">
        <h2 className="page-title">Clients</h2>
        {isOwner && <button className="btn btn-primary" onClick={openAdd}>+ Add client</button>}
      </div>

      <div className="card">
        <div className="toolbar">
          <input className="search-input" placeholder="Search by name, email or phone…" value={search} onChange={onSearch} />
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <p className="muted">Loading clients…</p>
        ) : clients.length === 0 ? (
          <p className="muted">{debouncedSearch ? 'No clients match your search.' : 'No clients yet.'}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Contact</th><th>GSTIN</th><th>State</th>{isOwner && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c._id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.email}<br /><small className="muted">{c.phone}</small></td>
                    <td>{c.gstin || <span className="muted">-</span>}</td>
                    <td>{c.state}</td>
                    {isOwner && (
                      <td className="actions">
                        <button className="btn btn-sm btn-secondary" onClick={() => openEdit(c)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => onDelete(c)}>Delete</button>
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
        <Modal title={editing ? 'Edit client' : 'Add client'} onClose={() => setModalOpen(false)}>
          <form onSubmit={onSubmit} noValidate>
            <div className="form-grid">
              {field('name', 'Name *')}
              {field('email', 'Email *', { type: 'email' })}
              {field('phone', 'Phone', { maxLength: 10, placeholder: '10-digit mobile' })}
              {field('gstin', 'GSTIN (optional)', { maxLength: 15 })}
              <label>
                State *
                <select name="state" value={form.state} onChange={onChange}>
                  <option value="">Select…</option>
                  {STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
                {errors.state && <span className="field-error">{errors.state}</span>}
              </label>
              <label className="span-2">Address<textarea name="address" rows="2" value={form.address} onChange={onChange} /></label>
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