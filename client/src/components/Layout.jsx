import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { to: '/', label: 'Dashboard', end: true },
    { to: '/board', label: 'Board' },
    { to: '/applications', label: 'Applications' },
    { to: '/interviews', label: 'Interviews' },
    { to: '/settings', label: 'Settings' },
  ];
  if (user.role === 'admin') links.push({ to: '/admin', label: 'Admin' });

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand" aria-label="ApplyTrack home">
            <span className="brand-mark" aria-hidden="true">&#10003;</span> ApplyTrack
          </NavLink>
          <button className="menu-toggle" aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen((o) => !o)}>
            Menu
          </button>
          <nav id="main-nav" className={`nav ${menuOpen ? 'open' : ''}`} aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMenuOpen(false)}>{l.label}</NavLink>
            ))}
            <span className="nav-user">{user.name}</span>
            <button className="btn btn-small" onClick={handleLogout}>Log out</button>
          </nav>
        </div>
      </header>
      <main id="main" className="container">
        <Outlet />
      </main>
    </>
  );
}
