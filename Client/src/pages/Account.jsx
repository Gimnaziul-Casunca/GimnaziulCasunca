import React, { useState } from 'react';
import { api } from '../api';
import { useUI } from '../components/ui.jsx';

// „Contul meu”: utilizatorul își schimbă singur parola
export default function Account({ user }) {
  const { toast } = useUI();
  const [d, setD] = useState({ current: '', password: '', password2: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');

  const errors = {};
  if (!d.current) errors.current = 'Introduceți parola actuală.';
  if (d.password.length < 6) errors.password = 'Minimum 6 caractere.';
  else if (d.password === d.current) errors.password = 'Parola nouă trebuie să fie diferită de cea actuală.';
  if (d.password2 !== d.password) errors.password2 = 'Parolele nu coincid.';
  const err = (k) => (touched && errors[k] ? <small className="err">{errors[k]}</small> : null);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const type = show ? 'text' : 'password';

  const save = async (e) => {
    e.preventDefault();
    setTouched(true); setError('');
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      const r = await api('PUT', '/me/password', { current: d.current, password: d.password });
      toast(r.message);
      setD({ current: '', password: '', password2: '' }); setTouched(false);
    } catch (err2) { setError(err2.message); }
    setBusy(false);
  };

  return (
    <div className="narrow">
      <form className="card account" onSubmit={save} noValidate>
        <h1>Contul meu</h1>
        <p className="muted small">Autentificat ca <b>{user.username}</b>. Aici vă puteți schimba parola.</p>
        {error && <div className="alert bad" role="alert">{error}</div>}
        <input type="text" name="username" value={user.username} autoComplete="username" readOnly hidden />
        <label className="field"><span>Parola actuală</span>
          <input type={type} value={d.current} onChange={set('current')} autoComplete="current-password" aria-invalid={!!(touched && errors.current)} />
          {err('current')}
        </label>
        <label className="field"><span>Parola nouă</span>
          <input type={type} value={d.password} onChange={set('password')} autoComplete="new-password" aria-invalid={!!(touched && errors.password)} />
          {err('password')}
        </label>
        <label className="field"><span>Repetați parola nouă</span>
          <input type={type} value={d.password2} onChange={set('password2')} autoComplete="new-password" aria-invalid={!!(touched && errors.password2)} />
          {err('password2')}
        </label>
        <label className="check small mb"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Arată parolele</label>
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Se salvează…' : 'Schimbă parola'}</button>
      </form>
    </div>
  );
}
