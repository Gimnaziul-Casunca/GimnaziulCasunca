import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { session } from '../api';

export default function Header({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const isAdmin = user && (user.username === 'DirectorAdmin' || (user.roles || []).includes('ADMIN'));
  const logout = () => { session.clear(); onLogout(); setOpen(false); nav('/'); };
  const close = () => setOpen(false);
  const ref = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <header className="topbar" ref={ref}>
      <div className="in">
        <Link to="/" className="brand" onClick={close}>
          <img src="/logo.png" alt="" width="38" height="38" />
          <span>Gimnaziul Cașunca<small>Note și medii</small></span>
        </Link>
        <button className="menu-btn" aria-label={open ? 'Închide meniul' : 'Deschide meniul'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '✕' : '☰'}</button>
        <nav className={`nav ${open ? 'open' : ''}`}>
          <NavLink to="/" end onClick={close}>Notele elevului</NavLink>
          {user && <NavLink to="/admin" onClick={close}>Administrare</NavLink>}
          {isAdmin && <NavLink to="/utilizatori" onClick={close}>Utilizatori</NavLink>}
          {isAdmin && <NavLink to="/an-nou" onClick={close}>An școlar nou</NavLink>}
          {user
            ? <span className="nav-user"><NavLink to="/cont" className="who" onClick={close} title="Contul meu: schimbarea parolei">👤 {user.username}</NavLink><button className="btn sm ghost" onClick={logout}>Ieșire</button></span>
            : <NavLink to="/login" className="login-link" onClick={close}>Autentificare</NavLink>}
        </nav>
      </div>
    </header>
  );
}
