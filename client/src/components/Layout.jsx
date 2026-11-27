import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/invoices', label: 'Invoices' },
  { to: '/clients', label: 'Clients' },
  { to: '/items', label: 'Items and services' },
  { to: '/reports', label: 'GST report' },
  { to: '/profile', label: 'Profile' },
];

export default function Layout() {
  const { user, logout, isOwner } = useAuth();
  const initials = user.name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">Bill<span>Sutra</span></div>
        <p className="rail-tag">{user.business?.name || 'GST invoicing'}</p>

        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{isOwner ? 'Owner' : 'Accountant, read-only'}</small>
            </div>
          </div>
          <button className="rail-logout" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
