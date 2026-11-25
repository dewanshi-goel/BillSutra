import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Layout() {
  const { user, logout, isOwner } = useAuth();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1 className="brand">Bill<span>Sutra</span></h1>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/invoices">Invoices</NavLink>
          <NavLink to="/clients">Clients</NavLink>
          <NavLink to="/items">Items</NavLink>
          <NavLink to="/reports">GST Reports</NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <strong>{user.name}</strong>
            <small>{isOwner ? 'Owner' : 'Accountant (read-only)'}</small>
          </div>
          <button className="btn btn-outline btn-block" onClick={logout}>Logout</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}