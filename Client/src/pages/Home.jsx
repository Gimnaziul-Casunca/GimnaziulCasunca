import React, { useState } from 'react';
import { api, sem } from '../api';
import { Segmented, Spinner, useUI } from '../components/ui.jsx';
import StudentCard from '../components/StudentCard.jsx';
import YearCard from '../components/YearCard.jsx';
import PrintSheet, { PrintButton } from '../components/PrintSheet.jsx';

// Pagina publică: părinții și elevii își văd notele după IDNP
export default function Home() {
  const { toast } = useUI();
  const [semester, setSemester] = useState('an'); // 'an' = tot anul (ambele semestre), '1', '2'
  const [idnp, setIdnp] = useState('');
  const [state, setState] = useState({ loading: false, student: null, year: null, error: '' });
  const valid = /^\d{13}$/.test(idnp);

  const search = async (e) => {
    e?.preventDefault();
    if (!valid) return setState({ loading: false, student: null, year: null, error: 'IDNP trebuie să aibă exact 13 cifre.' });
    setState({ loading: true, student: null, year: null, error: '' });
    const get = (n) => api('GET', `${sem(n, '/elev')}/${idnp}`).catch((err) => { if (err.status === 404) return null; throw err; });
    try {
      if (semester === 'an') {
        const [s1, s2] = await Promise.all([get('1'), get('2')]);
        if (!s1 && !s2) return setState({ loading: false, student: null, year: null, error: 'Nu am găsit niciun elev cu acest IDNP.' });
        setState({ loading: false, student: null, year: { s1, s2 }, error: '' });
      } else {
        const student = await get(semester);
        setState({ loading: false, student, year: null, error: student ? '' : 'Nu am găsit niciun elev cu acest IDNP în semestrul ales.' });
      }
    } catch (err) {
      setState({ loading: false, student: null, year: null, error: err.message });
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
        <p>Introduceți codul personal (IDNP) al elevului pentru a vedea notele și mediile pe discipline, pe semestre și media anuală.</p>
      </section>
      <form className="card search-card" onSubmit={search} noValidate>
        <Segmented label="Semestrul" value={semester} onChange={(v) => { setSemester(v); setState((s) => ({ ...s, student: null, year: null, error: '' })); }} options={[['an', 'Tot anul'], ['1', 'Semestrul I'], ['2', 'Semestrul II']]} />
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
      {(state.year || state.student) && (
        <>
          <PrintSheet title={state.year ? 'Situația anuală' : `Notele, ${semester === '2' ? 'Semestrul II' : 'Semestrul I'}`}>
            {state.year && <YearCard s1={state.year.s1} s2={state.year.s2} />}
            {state.student && <StudentCard student={state.student} semLabel={semester === '2' ? 'Semestrul II' : 'Semestrul I'} />}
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
