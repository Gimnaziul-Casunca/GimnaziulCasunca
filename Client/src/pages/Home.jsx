import React, { useState } from 'react';
import { api, sem } from '../api';
import { Segmented, Spinner, useUI } from '../components/ui.jsx';
import StudentCard from '../components/StudentCard.jsx';

// Pagina publică: părinții și elevii își văd notele după IDNP
export default function Home() {
  const { toast } = useUI();
  const [semester, setSemester] = useState('1');
  const [idnp, setIdnp] = useState('');
  const [state, setState] = useState({ loading: false, student: null, error: '' });
  const valid = /^\d{13}$/.test(idnp);

  const search = async (e) => {
    e?.preventDefault();
    if (!valid) return setState({ loading: false, student: null, error: 'IDNP trebuie să aibă exact 13 cifre.' });
    setState({ loading: true, student: null, error: '' });
    try {
      const student = await api('GET', `${sem(semester, '/elev')}/${idnp}`);
      setState({ loading: false, student, error: '' });
    } catch (err) {
      setState({ loading: false, student: null, error: err.status === 404 ? 'Nu am găsit niciun elev cu acest IDNP în semestrul ales.' : err.message });
    }
  };
  const share = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: 'Gimnaziul Cașunca – note', url });
      else { await navigator.clipboard.writeText(url); toast('Linkul a fost copiat.'); }
    } catch { /* anulat */ }
  };

  return (
    <div className="narrow">
      <section className="hero">
        <h1>Notele elevului</h1>
        <p>Introduceți codul personal (IDNP) al elevului pentru a vedea notele și mediile pe discipline.</p>
      </section>
      <form className="card search-card" onSubmit={search} noValidate>
        <Segmented label="Semestrul" value={semester} onChange={(v) => { setSemester(v); setState((s) => ({ ...s, student: null, error: '' })); }} options={[['1', 'Semestrul I'], ['2', 'Semestrul II']]} />
        <label className="field">
          <span>IDNP (13 cifre)</span>
          <div className="input-row">
            <input value={idnp} onChange={(e) => setIdnp(e.target.value.replace(/\D/g, '').slice(0, 13))} inputMode="numeric" autoComplete="off"
              placeholder="ex. 2001234567890" aria-invalid={!!state.error} aria-describedby="idnp-help" />
            <button className="btn primary" disabled={state.loading}>{state.loading ? 'Se caută…' : 'Caută'}</button>
          </div>
          <small id="idnp-help" className={`help ${idnp && !valid ? 'warn-text' : ''}`}>{idnp.length}/13 cifre</small>
        </label>
        {state.error && <div className="alert bad" role="alert">{state.error}</div>}
      </form>
      {state.loading && <Spinner label="Căutăm elevul…" />}
      {state.student && <StudentCard student={state.student} semLabel={semester === '2' ? 'Semestrul II' : 'Semestrul I'} />}
      <div className="share">
        <span className="muted small">Trimiteți pagina altor părinți</span>
        <button className="btn sm" type="button" onClick={share}>🔗 Distribuie linkul</button>
      </div>
    </div>
  );
}
