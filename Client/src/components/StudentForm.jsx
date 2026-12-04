import React, { useEffect, useMemo, useState } from 'react';
import { api, sem } from '../api';
import { Modal, Segmented, useUI } from './ui.jsx';
import { CLASSES, LABEL, SUBJECTS, average, fmt, formatGrades, parseGrades, subjectsFor, tone } from '../subjects';

const SUBJ_KEYS = SUBJECTS.map(([k]) => k);
const SEM_LABEL = { 1: 'Semestrul I', 2: 'Semestrul II' };
const gradesOf = (s) => Object.fromEntries(SUBJ_KEYS.map((k) => [k, s?.[k] ? formatGrades(s[k]) : '']));
const gradeErrors = (g) => {
  const e = {};
  for (const k of SUBJ_KEYS) if (parseGrades(g[k]).some((n) => n < 1 || n > 10)) e[k] = 'Notele trebuie să fie între 1 și 10.';
  return e;
};

// Adăugarea / modificarea unui elev și a notelor lui.
// La editare, notele se pun pe Semestrul I (implicit) sau, cu un click, pe Semestrul II, fără a închide fereastra.
export default function StudentForm({ student, semester, defaultClass, onClose, onSaved }) {
  const { toast } = useUI();
  const isNew = !student;
  const [d, setD] = useState(() => ({
    IDNP: student?.IDNP || '', Name: student?.Name || '', Surname: student?.Surname || '',
    Class: student ? String(student.Class) : (defaultClass ?? ''),
  }));
  // semestrul ale cărui note se văd în fereastră: la editare implicit Semestrul I
  const [tab, setTab] = useState(isNew ? (semester === '2' ? '2' : '1') : '1');
  // notele pe semestre + dacă elevul există deja în semestrul respectiv
  const [g, setG] = useState(() => ({ 1: gradesOf(semester === '2' ? null : student), 2: gradesOf(semester === '2' ? student : null) }));
  const [exists, setExists] = useState(() => ({ 1: !isNew && semester !== '2', 2: !isNew && semester === '2' }));
  const [dirty, setDirty] = useState({ 1: false, 2: false, who: false });
  const [loading, setLoading] = useState(!isNew);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  // la editare: citim elevul din ambele semestre
  useEffect(() => {
    if (isNew) return;
    let alive = true;
    api('GET', `/student/${student.IDNP}`)
      .then(({ s1, s2 }) => {
        if (!alive) return;
        setG((cur) => ({ 1: dirty[1] ? cur[1] : gradesOf(s1), 2: dirty[2] ? cur[2] : gradesOf(s2) }));
        setExists({ 1: !!s1, 2: !!s2 });
      })
      .catch((e) => alive && toast(`Notele celuilalt semestru nu au putut fi încărcate: ${e.message}`, 'bad'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setWho = (k) => (e) => { setD({ ...d, [k]: e.target.value }); setDirty((x) => ({ ...x, who: true })); };
  const setGrade = (k) => (e) => { const v = e.target.value; setG((cur) => ({ ...cur, [tab]: { ...cur[tab], [k]: v } })); setDirty((x) => ({ ...x, [tab]: true })); };

  const whoErrors = useMemo(() => {
    const e = {};
    if (!/^\d{13}$/.test(d.IDNP)) e.IDNP = 'IDNP trebuie să aibă exact 13 cifre.';
    if (!String(d.Name).trim()) e.Name = 'Numele este obligatoriu.';
    if (!String(d.Surname).trim()) e.Surname = 'Prenumele este obligatoriu.';
    if (d.Class === '') e.Class = 'Alegeți clasa.';
    return e;
  }, [d]);
  const tabErrors = useMemo(() => gradeErrors(g[tab]), [g, tab]);
  const errors = { ...whoErrors, ...tabErrors };
  const cur = g[tab];
  const keys = all ? SUBJ_KEYS : subjectsFor(d.Class === '' ? -1 : +d.Class, cur);

  // ce semestre se salvează: elev nou → semestrul ales; la editare → semestrele cu note modificate,
  // plus cele în care elevul există, dacă s-au schimbat numele / clasa
  const toSave = () => {
    if (isNew) return [tab];
    const list = ['1', '2'].filter((s) => dirty[s] || (dirty.who && exists[s]));
    return list.length ? list : [tab];
  };

  const save = async () => {
    setTouched(true);
    const targets = toSave();
    if (Object.keys(whoErrors).length) { toast('Verificați câmpurile marcate cu roșu.', 'bad'); return; }
    const bad = targets.find((s) => Object.keys(gradeErrors(g[s])).length);
    if (bad) { setTab(bad); toast(`Verificați notele din ${SEM_LABEL[bad]}.`, 'bad'); return; }
    setBusy(true);
    const done = [];
    try {
      for (const s of targets) {
        const body = { ...d, Class: +d.Class, ...g[s] };
        if (exists[s]) await api('PUT', `${sem(s, '/modstud')}/${d.IDNP}`, body);
        else await api('POST', sem(s, '/newstud'), body);
        setExists((x) => ({ ...x, [s]: true }));
        setDirty((x) => ({ ...x, [s]: false }));
        done.push(SEM_LABEL[s]);
      }
      toast(isNew ? `Elevul ${d.Name} ${d.Surname} a fost adăugat în ${done[0]}.` : `Modificările au fost salvate (${done.join(' și ')}).`);
      onSaved();
    } catch (e) {
      toast(done.length ? `${done.join(' și ')}: salvat. Eroare la următorul semestru: ${e.message}` : e.message, 'bad');
      setBusy(false);
    }
  };
  const err = (k) => (touched && errors[k] ? <small className="err">{errors[k]}</small> : null);
  const semOpt = (s) => [s, `${SEM_LABEL[s]}${dirty[s] ? ' •' : ''}`];

  return (
    <Modal title={isNew ? 'Adaugă elev' : `Editează: ${student.Name} ${student.Surname}`} wide onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Renunță</button><button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Se salvează…' : isNew ? 'Adaugă elevul' : 'Salvează'}</button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <div className="grid g2">
          <label className="field"><span>IDNP</span>
            <input value={d.IDNP} onChange={(e) => setD({ ...d, IDNP: e.target.value.replace(/\D/g, '').slice(0, 13) })} inputMode="numeric" autoComplete="off" disabled={!isNew} aria-invalid={!!(touched && errors.IDNP)} />
            {err('IDNP')}
          </label>
          <label className="field"><span>Clasa</span>
            <select value={d.Class} onChange={setWho('Class')} aria-invalid={!!(touched && errors.Class)}>
              <option value="">— alegeți —</option>
              {CLASSES.map((c) => <option key={c} value={c}>Clasa {c}</option>)}
            </select>
            {err('Class')}
          </label>
          <label className="field"><span>Nume</span><input value={d.Name} onChange={setWho('Name')} autoCapitalize="words" autoComplete="off" aria-invalid={!!(touched && errors.Name)} />{err('Name')}</label>
          <label className="field"><span>Prenume</span><input value={d.Surname} onChange={setWho('Surname')} autoCapitalize="words" autoComplete="off" aria-invalid={!!(touched && errors.Surname)} />{err('Surname')}</label>
        </div>

        <div className="sem-switch">
          <span className="small"><b>{isNew ? 'Adaug elevul în:' : 'Notele pentru:'}</b></span>
          <Segmented label="Semestrul notelor" value={tab} onChange={setTab} options={[semOpt('1'), semOpt('2')]} />
        </div>
        {!isNew && !loading && !exists[tab] && (
          <div className="alert info small">Elevul nu figurează încă în {SEM_LABEL[tab]}. Va fi adăugat acolo când salvați notele.</div>
        )}

        <div className="row between section-h">
          <h3 className="m0">Note: {SEM_LABEL[tab]}</h3>
          <label className="check small"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> toate disciplinele</label>
        </div>
        <p className="muted small m0 mb">Notele se scriu separate prin virgulă, ex. <code>9, 10, 8</code> (merge și cu spațiu). Media se calculează automat.{!isNew && ' Puteți completa ambele semestre și apăsa o singură dată „Salvează”.'}</p>
        {loading ? <p className="muted small">Se încarcă notele…</p>
          : d.Class === '' && !all ? <div className="alert info">Alegeți clasa ca să vedeți disciplinele ei.</div> : (
            <div className="grades-grid">
              {keys.map((k) => {
                const a = average(cur[k]);
                return (
                  <label key={`${tab}-${k}`} className="field grade-field"><span>{LABEL[k]}</span>
                    <div className="input-row">
                      <input value={cur[k] || ''} onChange={setGrade(k)} autoComplete="off" placeholder="ex. 9, 10, 8" aria-invalid={!!(touched && errors[k])} />
                      <span className={`pill ${tone(a)}`} title="Media">{fmt(a)}</span>
                    </div>
                    {err(k)}
                  </label>
                );
              })}
            </div>
          )}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
