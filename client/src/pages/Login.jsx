import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../services/api';

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) return setError('Email and password are required');
    setSubmitting(true);
    try {
      await login(form.email, form.password);
      toast.show('Welcome back!');
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit} noValidate>
        <h1 className="brand">Bill<span>Sutra</span></h1>
        <p className="muted">GST invoicing made simple</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label>Email<input type="email" name="email" value={form.email} onChange={onChange} autoComplete="email" /></label>
        <label>Password<input type="password" name="password" value={form.password} onChange={onChange} autoComplete="current-password" /></label>
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Signing in…' : 'Login'}</button>
        <p className="muted center">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </div>
  );
}