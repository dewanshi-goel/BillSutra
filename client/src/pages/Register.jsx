import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../services/api';
import { STATES, GSTIN_REGEX } from '../utils/constants';
import AuthShell from '../components/AuthShell';

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', businessName: '', state: '', gstin: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Client-side checks give fast feedback. The server validates again.
  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid e-mail';
    if (form.password.length < 8) e.password = 'Use at least 8 characters';
    if (!form.businessName.trim()) e.businessName = 'Enter your business name';
    if (!form.state) e.state = 'Choose the state you sell from';
    if (form.gstin && !GSTIN_REGEX.test(form.gstin.toUpperCase())) e.gstin = 'GSTIN should look like 23ABCDE1234F1Z5';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setApiError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await register(form);
      toast.show('Account created');
      navigate('/');
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, type = 'text', props = {}) => (
    <label>
      {label}
      <input type={type} name={name} value={form[name]} onChange={onChange} {...props} />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </label>
  );

  return (
    <AuthShell>
      <form className="auth-form wide" onSubmit={onSubmit} noValidate>
        <div className="brand auth-mobile-brand">Bill<span>Sutra</span></div>
        <h2>Create your account</h2>
        <p className="muted">Your state decides whether invoices charge CGST + SGST or IGST.</p>
        {apiError && <div className="alert alert-error">{apiError}</div>}
        {field('name', 'Your name')}
        {field('email', 'E-mail', 'email', { autoComplete: 'email' })}
        {field('password', 'Password', 'password', { autoComplete: 'new-password' })}
        {field('businessName', 'Business name')}
        <label>
          State
          <select name="state" value={form.state} onChange={onChange}>
            <option value="">Choose a state…</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {errors.state && <span className="field-error">{errors.state}</span>}
        </label>
        {field('gstin', 'GSTIN (optional)', 'text', { placeholder: '23ABCDE1234F1Z5', maxLength: 15 })}
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</button>
        <p className="muted auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
      </form>
    </AuthShell>
  );
}
