import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { session } from '../api';

export default function Header({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const isAdmin = user && (user.username === 'DirectorAdmin' || (user.roles || []).includes('ADMIN'));
  const logout = () => { session.clear(); onLogout(); setOpen(false); nav('/'); };
  const close = () => setOpen(false);
  return (
    <header className="topbar">
      <div className="in">
        <Link to="/" className="brand" onClick={close}>
          <img src="/logo.png" alt="" width="38" height="38" />
          <span>Gimnaziul Cașunca<small>Note și medii</small></span>
        </Link>
        <button className="menu-btn" aria-label="Meniu" aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
        <nav className={`nav ${open ? 'open' : ''}`}>
          <NavLink to="/" end onClick={close}>Notele elevului</NavLink>
          {user && <NavLink to="/admin" onClick={close}>Administrare</NavLink>}
          {isAdmin && <NavLink to="/an-nou" onClick={close}>An școlar nou</NavLink>}
          {user
            ? <span className="nav-user"><span className="who">👤 {user.username}</span><button className="btn sm ghost" onClick={logout}>Ieșire</button></span>
            : <NavLink to="/login" className="login-link" onClick={close}>Autentificare</NavLink>}
        </nav>
      </div>
    </header>
  );
}
