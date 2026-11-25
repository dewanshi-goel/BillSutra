import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { STATES, GSTIN_REGEX } from '../utils/constants';

export default function Profile() {
  const { user, setUser, isOwner } = useAuth();
  const toast = useToast();
  const b = user.business || {};
  const [form, setForm] = useState({
    name: user.name, businessName: b.name || '', gstin: b.gstin || '',
    address: b.address || '', state: b.state || '', logo: b.logo || '',
  });
  const [saving, setSaving] = useState(false);

  // accountant management (owner only)
  const [accountants, setAccountants] = useState([]);
  const [acc, setAcc] = useState({ name: '', email: '', password: '' });
  const [addingAcc, setAddingAcc] = useState(false);

  useEffect(() => {
    if (isOwner) api.get('/auth/accountants').then((r) => setAccountants(r.data.data)).catch(() => {});
  }, [isOwner]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const saveProfile = async (e) => {
    e.preventDefault();
    if (form.gstin && !GSTIN_REGEX.test(form.gstin.toUpperCase())) return toast.show('Invalid GSTIN format', 'error');
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', form);
      setUser(res.data.data);
      toast.show('Profile updated');
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const addAccountant = async (e) => {
    e.preventDefault();
    setAddingAcc(true);
    try {
      const res = await api.post('/auth/accountants', acc);
      setAccountants([res.data.data, ...accountants]);
      setAcc({ name: '', email: '', password: '' });
      toast.show('Accountant created');
    } catch (err) {
      toast.show(getErrorMessage(err), 'error');
    } finally {
      setAddingAcc(false);
    }
  };

  // Accountants only see their own name/email (they have no business profile of their own).
  if (!isOwner) {
    return (
      <>
        <h2 className="page-title">Profile</h2>
        <div className="card"><p><strong>{user.name}</strong></p><p className="muted">{user.email} · Accountant (read-only)</p></div>
      </>
    );
  }

  return (
    <>
      <h2 className="page-title">Profile</h2>
      <form className="card form-grid" onSubmit={saveProfile}>
        <label>Your name<input name="name" value={form.name} onChange={onChange} required /></label>
        <label>Email<input value={user.email} disabled /></label>
        <label>Business name<input name="businessName" value={form.businessName} onChange={onChange} required /></label>
        <label>GSTIN<input name="gstin" value={form.gstin} onChange={onChange} maxLength={15} /></label>
        <label>State
          <select name="state" value={form.state} onChange={onChange} required>
            <option value="">Select…</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Logo URL (optional)<input name="logo" value={form.logo} onChange={onChange} /></label>
        <label className="span-2">Address<textarea name="address" rows="3" value={form.address} onChange={onChange} /></label>
        <div className="span-2"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form>

      <h3 className="section-title">Accountants (read-only access)</h3>
      <form className="card form-grid" onSubmit={addAccountant}>
        <label>Name<input value={acc.name} onChange={(e) => setAcc({ ...acc, name: e.target.value })} required /></label>
        <label>Email<input type="email" value={acc.email} onChange={(e) => setAcc({ ...acc, email: e.target.value })} required /></label>
        <label>Password<input type="password" minLength={8} value={acc.password} onChange={(e) => setAcc({ ...acc, password: e.target.value })} required /></label>
        <div className="align-end"><button className="btn btn-primary" disabled={addingAcc}>{addingAcc ? 'Adding…' : 'Add accountant'}</button></div>
      </form>
      <div className="card">
        {accountants.length === 0 ? <p className="muted">No accountants yet.</p> : (
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th></tr></thead>
            <tbody>{accountants.map((a) => <tr key={a._id}><td>{a.name}</td><td>{a.email}</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </>
  );
}