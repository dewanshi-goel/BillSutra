import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../services/api';
import { STATES, GSTIN_REGEX } from '../utils/constants';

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

  // Client-side validation for fast feedback. The server validates again (never trust the client).
  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    if (form.password.length < 8) e.password = 'Minimum 8 characters';
    if (!form.businessName.trim()) e.businessName = 'Business name is required';
    if (!form.state) e.state = 'Select your state';
    if (form.gstin && !GSTIN_REGEX.test(form.gstin.toUpperCase())) e.gstin = 'Invalid GSTIN format';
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
      toast.show('Account created!');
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
    <div className="auth-page">
      <form className="card auth-card wide" onSubmit={onSubmit} noValidate>
        <h1 className="brand">Bill<span>Sutra</span></h1>
        <p className="muted">Create your business account</p>
        {apiError && <div className="alert alert-error">{apiError}</div>}
        {field('name', 'Your name')}
        {field('email', 'Email', 'email', { autoComplete: 'email' })}
        {field('password', 'Password', 'password', { autoComplete: 'new-password' })}
        {field('businessName', 'Business name')}
        <label>
          State
          <select name="state" value={form.state} onChange={onChange}>
            <option value="">Select state…</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {errors.state && <span className="field-error">{errors.state}</span>}
        </label>
        {field('gstin', 'GSTIN (optional)', 'text', { placeholder: '27ABCDE1234F1Z5', maxLength: 15 })}
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Creating…' : 'Register'}</button>
        <p className="muted center">Already registered? <Link to="/login">Login</Link></p>
      </form>
    </div>
  );
}