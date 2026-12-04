import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, session } from '../api';

export default function Login({ onLogin }) {
  const nav = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api('POST', '/login', form);
      const s = { token: r.token, username: r.username, roles: r.roles || [] };
      session.set(s); onLogin(s); nav('/admin');
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <div className="center-page">
      <form className="card login" onSubmit={submit}>
        <img src="/logo.svg" alt="" width="64" height="64" className="login-logo" />
        <h1>Autentificare</h1>
        <p className="muted small">Pentru profesori și administrația școlii.</p>
        {error && <div className="alert bad" role="alert">{error}</div>}
        <label className="field"><span>Utilizator</span>
          <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="username" autoCapitalize="off" required />
        </label>
        <label className="field"><span>Parola</span>
          <div className="input-row">
            <input type={show ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" required />
            <button type="button" className="btn" onClick={() => setShow(!show)} aria-label={show ? 'Ascunde parola' : 'Arată parola'}>{show ? '🙈' : '👁'}</button>
          </div>
        </label>
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Se verifică…' : 'Intră în cont'}</button>
      </form>
    </div>
  );
}
