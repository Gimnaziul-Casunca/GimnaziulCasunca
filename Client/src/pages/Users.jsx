import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, Modal, Spinner, useUI } from '../components/ui.jsx';

const isAdminUser = (u) => (u.roles || []).includes('ADMIN') || u.username === 'DirectorAdmin';

// Formular: cont nou (username + parolă + rol) sau resetare parolă (doar parolă)
function UserForm({ target, onClose, onSaved }) {
  const { toast } = useUI();
  const isReset = !!target;
  const [d, setD] = useState({ username: '', password: '', password2: '', role: 'USER' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  const errors = {};
  if (!isReset && !/^[\w.-]{3,30}$/.test(d.username.trim())) errors.username = 'Între 3 și 30 de caractere: litere, cifre, . _ -';
  if (d.password.length < 6) errors.password = 'Minimum 6 caractere.';
  if (d.password2 !== d.password) errors.password2 = 'Parolele nu coincid.';

  const save = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      if (isReset) {
        const r = await api('PUT', `/users/${target.id}/password`, { password: d.password });
        toast(r.message);
      } else {
        await api('POST', '/registration', { username: d.username.trim(), password: d.password, role: d.role });
        toast(`Contul „${d.username.trim()}” a fost creat.`);
      }
      onSaved();
    } catch (err) { toast(err.message, 'bad'); setBusy(false); }
  };
  const err = (k) => (touched && errors[k] ? <small className="err">{errors[k]}</small> : null);

  return (
    <Modal title={isReset ? `Parolă nouă: ${target.username}` : 'Cont nou'} small onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Renunță</button><button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Se salvează…' : isReset ? 'Schimbă parola' : 'Creează contul'}</button></>}>
      <form onSubmit={save} noValidate>
        {!isReset && (
          <>
            <label className="field"><span>Utilizator</span>
              <input value={d.username} onChange={(e) => setD({ ...d, username: e.target.value })} autoComplete="off" autoCapitalize="off" aria-invalid={!!(touched && errors.username)} />
              {err('username')}
            </label>
            <label className="field"><span>Rol</span>
              <select value={d.role} onChange={(e) => setD({ ...d, role: e.target.value })}>
                <option value="USER">Profesor: elevi, note, medii</option>
                <option value="ADMIN">Administrator: în plus conturi și an școlar nou</option>
              </select>
            </label>
          </>
        )}
        <label className="field"><span>{isReset ? 'Parola nouă' : 'Parola'}</span>
          <div className="input-row">
            <input type={show ? 'text' : 'password'} value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} autoComplete="new-password" aria-invalid={!!(touched && errors.password)} />
            <button type="button" className="btn" onClick={() => setShow(!show)} aria-label={show ? 'Ascunde parola' : 'Arată parola'}>{show ? '🙈' : '👁'}</button>
          </div>
          {err('password')}
        </label>
        <label className="field"><span>Repetați parola</span>
          <input type={show ? 'text' : 'password'} value={d.password2} onChange={(e) => setD({ ...d, password2: e.target.value })} autoComplete="new-password" aria-invalid={!!(touched && errors.password2)} />
          {err('password2')}
        </label>
        {isReset && <p className="muted small m0">Comunicați parola nouă profesorului pe o cale sigură (nu prin grupuri publice).</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

// Pagina „Utilizatori”: conturile profesorilor (doar administratorul)
export default function Users({ user }) {
  const { toast, confirm } = useUI();
  const [data, setData] = useState({ loading: true, list: [], error: '' });
  const [form, setForm] = useState(null); // { target: null } = cont nou, { target: u } = resetare parolă

  const load = useCallback(async () => {
    setData((d) => ({ ...d, loading: true, error: '' }));
    try {
      const list = await api('GET', '/users');
      setData({ loading: false, list: Array.isArray(list) ? list : [], error: '' });
    } catch (e) { setData({ loading: false, list: [], error: e.message }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (u) => {
    const ok = await confirm({ title: 'Șterge contul', text: `Ștergeți contul „${u.username}”? Persoana nu se va mai putea autentifica.`, ok: 'Șterge', danger: true });
    if (!ok) return;
    try { const r = await api('DELETE', `/users/${u.id}`); toast(r.message); load(); }
    catch (e) { toast(e.message, 'bad'); }
  };

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Utilizatori</h1>
          <p className="muted small m0">Conturile profesorilor și ale administrației.</p>
        </div>
        <button className="btn accent" onClick={() => setForm({ target: null })}>+ Cont nou</button>
      </div>

      {data.loading ? <Spinner /> : data.error ? <div className="alert bad">{data.error} <button className="btn sm" onClick={load}>Reîncearcă</button></div>
        : !data.list.length ? <Empty icon="👥" title="Nu există conturi" />
          : (
            <>
              <p className="muted small count">{data.list.length} conturi</p>
              <div className="tbl-wrap">
                <table className="tbl cards-mobile users-tbl">
                  <thead><tr><th>Utilizator</th><th>Rol</th><th><span className="sr">Acțiuni</span></th></tr></thead>
                  <tbody>
                    {data.list.map((u) => {
                      const self = u.username === user.username;
                      return (
                        <tr key={u.id}>
                          <td data-label="Utilizator"><b>👤 {u.username}</b>{self && <span className="muted small"> (dvs.)</span>}</td>
                          <td data-label="Rol"><span className={`pill ${isAdminUser(u) ? 'top' : ''}`}>{isAdminUser(u) ? 'Administrator' : 'Profesor'}</span></td>
                          <td className="actions">
                            <button className="btn sm" onClick={() => setForm({ target: u })}>Parolă nouă</button>
                            <button className="btn sm danger" onClick={() => remove(u)} disabled={self} title={self ? 'Nu vă puteți șterge propriul cont' : undefined}>Șterge</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

      {form && <UserForm target={form.target} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </div>
  );
}
