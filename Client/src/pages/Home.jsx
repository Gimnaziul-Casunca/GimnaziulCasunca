import React, { useState } from 'react';
import { api, sem } from '../api';
import { Spinner, useUI } from '../components/ui.jsx';
import StudentCard from '../components/StudentCard.jsx';
import YearCard from '../components/YearCard.jsx';
import PrintSheet, { PrintButton } from '../components/PrintSheet.jsx';
import { SUBJECTS, parseGrades } from '../subjects';

// numărul total de note ale elevului într-un semestru
const gradeCount = (s) => (s ? SUBJECTS.reduce((n, [k]) => n + parseGrades(s[k]).length, 0) : 0);

// Pagina publică: părinții și elevii își văd notele după IDNP
export default function Home() {
  const { toast } = useUI();
  const [idnp, setIdnp] = useState('');
  const [state, setState] = useState({ loading: false, year: null, error: '' });
  const valid = /^\d{13}$/.test(idnp);

  const search = async (e) => {
    e?.preventDefault();
    if (!valid) return setState({ loading: false, year: null, error: 'IDNP trebuie să aibă exact 13 cifre.' });
    setState({ loading: true, year: null, error: '' });
    const get = (n) => api('GET', `${sem(n, '/elev')}/${idnp}`).catch((err) => { if (err.status === 404) return null; throw err; });
    try {
      const [s1, s2] = await Promise.all([get('1'), get('2')]);
      if (!s1 && !s2) return setState({ loading: false, year: null, error: 'Nu am găsit niciun elev cu acest IDNP.' });
      setState({ loading: false, year: { s1, s2 }, error: '' });
    } catch (err) {
      setState({ loading: false, year: null, error: err.message });
    }
  };
  // fișele pe semestre: dacă în Semestrul II sunt mai mult de o notă, Semestrul II apare primul
  const semCards = ({ s1, s2 }) => {
    const cards = [s1 && ['1', s1, 'Semestrul I'], s2 && ['2', s2, 'Semestrul II']].filter(Boolean);
    if (gradeCount(s2) > 1) cards.reverse();
    return cards.map(([k, st, label]) => <StudentCard key={k} student={st} semLabel={label} />);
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
        <p>Introduceți codul personal (IDNP) al elevului pentru a vedea notele pe ambele semestre și media anuală.</p>
      </section>
      <form className="card search-card" onSubmit={search} noValidate>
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
      {state.year && (
        <>
          <PrintSheet title="Notele elevului">
            {semCards(state.year)}
            {state.year.s1 && state.year.s2 && <YearCard s1={state.year.s1} s2={state.year.s2} />}
          </PrintSheet>
          <div className="print-row"><PrintButton /></div>
        </>
      )}
      <div className="share">
        <span className="muted small">Trimiteți pagina altor părinți</span>
        <button className="btn sm" type="button" onClick={share}>🔗 Distribuie linkul</button>
      </div>
    </div>
  );
}
