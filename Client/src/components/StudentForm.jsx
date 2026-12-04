import React, { useMemo, useState } from 'react';
import { api, sem } from '../api';
import { Modal, useUI } from './ui.jsx';
import { CLASSES, LABEL, SUBJECTS, average, fmt, parseGrades, subjectsFor, tone } from '../subjects';

const empty = () => ({ IDNP: '', Name: '', Surname: '', Class: '', ...Object.fromEntries(SUBJECTS.map(([k]) => [k, ''])) });

// Adăugarea / modificarea unui elev și a notelor lui
export default function StudentForm({ student, semester, defaultClass, onClose, onSaved }) {
  const { toast } = useUI();
  const isNew = !student;
  const [d, setD] = useState(() => ({ ...empty(), ...(student || {}), Class: student ? String(student.Class) : (defaultClass ?? '') }));
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  const errors = useMemo(() => {
    const e = {};
    if (!/^\d{13}$/.test(d.IDNP)) e.IDNP = 'IDNP trebuie să aibă exact 13 cifre.';
    if (!String(d.Name).trim()) e.Name = 'Numele este obligatoriu.';
    if (!String(d.Surname).trim()) e.Surname = 'Prenumele este obligatoriu.';
    if (d.Class === '') e.Class = 'Alegeți clasa.';
    for (const [k] of SUBJECTS) if (parseGrades(d[k]).some((n) => n < 1 || n > 10)) e[k] = 'Notele trebuie să fie între 1 și 10.';
    return e;
  }, [d]);
  const keys = all ? SUBJECTS.map(([k]) => k) : subjectsFor(d.Class === '' ? -1 : +d.Class, d);

  const save = async () => {
    setTouched(true);
    if (Object.keys(errors).length) { toast('Verificați câmpurile marcate cu roșu.', 'bad'); return; }
    setBusy(true);
    try {
      const body = { ...d, Class: +d.Class };
      if (isNew) await api('POST', sem(semester, '/newstud'), body);
      else await api('PUT', `${sem(semester, '/modstud')}/${student.IDNP}`, body);
      toast(isNew ? `Elevul ${d.Name} ${d.Surname} a fost adăugat.` : 'Modificările au fost salvate.');
      onSaved();
    } catch (e) { toast(e.message, 'bad'); setBusy(false); }
  };
  const err = (k) => touched && errors[k] ? <small className="err">{errors[k]}</small> : null;

  return (
    <Modal title={isNew ? 'Adaugă elev' : `Editează: ${student.Name} ${student.Surname}`} wide onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Renunță</button><button className="btn primary" onClick={save} disabled={busy}>{busy ? 'Se salvează…' : isNew ? 'Adaugă elevul' : 'Salvează'}</button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <p className="muted small m0 mb">Semestrul {semester === '2' ? 'II' : 'I'}</p>
        <div className="grid g2">
          <label className="field"><span>IDNP</span>
            <input value={d.IDNP} onChange={(e) => setD({ ...d, IDNP: e.target.value.replace(/\D/g, '').slice(0, 13) })} inputMode="numeric" autoComplete="off" disabled={!isNew} aria-invalid={!!(touched && errors.IDNP)} />
            {err('IDNP')}
          </label>
          <label className="field"><span>Clasa</span>
            <select value={d.Class} onChange={set('Class')} aria-invalid={!!(touched && errors.Class)}>
              <option value="">— alegeți —</option>
              {CLASSES.map((c) => <option key={c} value={c}>Clasa {c}</option>)}
            </select>
            {err('Class')}
          </label>
          <label className="field"><span>Nume</span><input value={d.Name} onChange={set('Name')} autoCapitalize="words" autoComplete="off" aria-invalid={!!(touched && errors.Name)} />{err('Name')}</label>
          <label className="field"><span>Prenume</span><input value={d.Surname} onChange={set('Surname')} autoCapitalize="words" autoComplete="off" aria-invalid={!!(touched && errors.Surname)} />{err('Surname')}</label>
        </div>

        <div className="row between section-h">
          <h3 className="m0">Note</h3>
          <label className="check small"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> toate disciplinele</label>
        </div>
        <p className="muted small m0 mb">Notele se scriu separate prin spațiu, ex. <code>9 10 8</code>. Media se calculează automat.</p>
        {d.Class === '' && !all ? <div className="alert info">Alegeți clasa ca să vedeți disciplinele ei.</div> : (
          <div className="grades-grid">
            {keys.map((k) => {
              const a = average(d[k]);
              return (
                <label key={k} className="field grade-field"><span>{LABEL[k]}</span>
                  <div className="input-row">
                    <input value={d[k] || ''} onChange={set(k)} autoComplete="off" placeholder="ex. 9 10 8" aria-invalid={!!(touched && errors[k])} />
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
