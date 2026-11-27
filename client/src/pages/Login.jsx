import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../services/api';
import AuthShell from '../components/AuthShell';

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
    if (!form.email || !form.password) return setError('Enter your e-mail and password.');
    setSubmitting(true);
    try {
      await login(form.email, form.password);
      toast.show('Signed in');
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="brand auth-mobile-brand">Bill<span>Sutra</span></div>
        <h2>Sign in</h2>
        <p className="muted">Use the e-mail you registered with.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label>E-mail<input type="email" name="email" value={form.email} onChange={onChange} autoComplete="email" /></label>
        <label>Password<input type="password" name="password" value={form.password} onChange={onChange} autoComplete="current-password" /></label>
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted auth-switch">New to BillSutra? <Link to="/register">Create an account</Link></p>
      </form>
    </AuthShell>
  );
}
