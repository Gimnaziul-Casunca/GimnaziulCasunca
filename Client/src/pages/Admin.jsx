import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, sem } from '../api';
import { Empty, Modal, Segmented, Spinner, useUI } from '../components/ui.jsx';
import StudentCard from '../components/StudentCard.jsx';
import StudentForm from '../components/StudentForm.jsx';
import { CLASSES, LABEL, SUBJECTS, fmt, overall, parseGrades, subjectsFor, tone } from '../subjects';

const PAGE = 40;
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function useDebounced(value, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

function download(name, rows) {
  const cell = (v) => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Admin({ user }) {
  const { toast, confirm } = useUI();
  const [semester, setSemester] = useState(() => localStorage.getItem('gc_sem') || '1');
  const [cls, setCls] = useState(() => localStorage.getItem('gc_cls') ?? '');
  const [tab, setTab] = useState('elevi');
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [data, setData] = useState({ loading: true, list: [], error: '' });
  const [limit, setLimit] = useState(PAGE);
  const [form, setForm] = useState(null); // { student } sau { student: null } pentru elev nou
  const [view, setView] = useState(null);
  const [medBusy, setMedBusy] = useState(false);
  const semLabel = semester === '2' ? 'Semestrul II' : 'Semestrul I';

  useEffect(() => { localStorage.setItem('gc_sem', semester); localStorage.setItem('gc_cls', cls); }, [semester, cls]);

  const load = useCallback(async () => {
    setData((d) => ({ ...d, loading: true, error: '' }));
    try {
      const base = tab === 'medii' ? sem(semester, '/getclassmed') : sem(semester, '/getclass');
      const list = await api('GET', `${base}?class=${encodeURIComponent(cls)}`);
      setData({ loading: false, list: Array.isArray(list) ? list : [], error: '' });
    } catch (e) {
      setData({ loading: false, list: [], error: e.message });
    }
  }, [semester, cls, tab]);
  useEffect(() => { load(); setLimit(PAGE); }, [load]);

  const filtered = useMemo(() => {
    const nq = norm(query.trim());
    return nq ? data.list.filter((s) => norm(`${s.Name} ${s.Surname} ${s.Surname} ${s.Name} ${s.IDNP}`).includes(nq)) : data.list;
  }, [data.list, query]);
  const shown = filtered.slice(0, limit);

  const remove = async (s) => {
    const ok = await confirm({ title: 'Șterge elevul', text: `Ștergeți elevul ${s.Name} ${s.Surname} (clasa ${s.Class}) din ${semLabel}? Notele lui se pierd.`, ok: 'Șterge', danger: true });
    if (!ok) return;
    try { await api('DELETE', `${sem(semester, '/delstud')}/${s.IDNP}`); toast('Elevul a fost șters.'); load(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  const recompute = async () => {
    setMedBusy(true);
    try { const r = await api('GET', sem(semester, '/newmed')); toast(`Mediile au fost recalculate (${r.updated} elevi).`); await load(); }
    catch (e) { toast(e.message, 'bad'); }
    setMedBusy(false);
  };
  const exportCsv = () => {
    const keys = SUBJECTS.map(([k]) => k);
    const rows = [['IDNP', 'Nume', 'Prenume', 'Clasa', ...keys.map((k) => LABEL[k]), 'Media generală']];
    for (const s of filtered) rows.push([s.IDNP, s.Name, s.Surname, s.Class, ...keys.map((k) => s[k] || ''), tab === 'medii' ? s.Medie : overall(s, subjectsFor(s.Class, s)) ?? '']);
    download(`${tab === 'medii' ? 'medii' : 'note'}_sem${semester}${cls !== '' ? '_clasa' + cls : ''}.csv`, rows);
  };

  const medKeys = useMemo(() => SUBJECTS.map(([k]) => k).filter((k) => filtered.some((s) => s[k] && +s[k])), [filtered]);

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Administrare</h1>
          <p className="muted small m0">Bun venit, {user.username}. Datele afișate: <b>{semLabel}</b>{cls !== '' ? `, clasa ${cls}` : ', toate clasele'}.</p>
        </div>
        <button className="btn accent" onClick={() => setForm({ student: null })}>+ Adaugă elev</button>
      </div>

      <div className="toolbar card">
        <Segmented label="Semestrul" value={semester} onChange={setSemester} options={[['1', 'Sem. I'], ['2', 'Sem. II']]} />
        <label className="field inline"><span>Clasa</span>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">Toate clasele</option>
            {CLASSES.map((c) => <option key={c} value={c}>Clasa {c}</option>)}
          </select>
        </label>
        <input type="search" className="grow" placeholder="Caută după nume sau IDNP…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Caută elev" />
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'elevi'} className={tab === 'elevi' ? 'on' : ''} onClick={() => setTab('elevi')}>Elevi și note</button>
        <button role="tab" aria-selected={tab === 'medii'} className={tab === 'medii' ? 'on' : ''} onClick={() => setTab('medii')}>Medii</button>
        <span className="grow" />
        {tab === 'medii' && <button className="btn sm primary" onClick={recompute} disabled={medBusy}>{medBusy ? 'Se calculează…' : '↻ Recalculează mediile'}</button>}
        <button className="btn sm" onClick={exportCsv} disabled={!filtered.length}>⬇ Export CSV</button>
      </div>

      {data.loading ? <Spinner /> : data.error ? <div className="alert bad">{data.error} <button className="btn sm" onClick={load}>Reîncearcă</button></div>
        : !filtered.length ? (
          <Empty icon={query ? '🔎' : '🎒'} title={query ? 'Niciun elev găsit' : tab === 'medii' ? 'Nu sunt medii calculate' : 'Nu există elevi'}>
            {query ? <p>Încercați alt nume sau IDNP.</p>
              : tab === 'medii' ? <p>Apăsați „Recalculează mediile” ca să le calculați din notele {semLabel.toLowerCase().replace('semestrul', 'semestrului')}.</p>
                : <><p>Adăugați primul elev în {semLabel}{cls !== '' ? `, clasa ${cls}` : ''}.</p><button className="btn accent" onClick={() => setForm({ student: null })}>+ Adaugă elev</button></>}
          </Empty>
        ) : tab === 'elevi' ? (
          <>
            <p className="muted small count">{filtered.length} elevi{filtered.length > shown.length ? ` · afișați ${shown.length}` : ''}</p>
            <div className="tbl-wrap">
              <table className="tbl cards-mobile">
                <thead><tr><th>Elev</th><th>Clasa</th><th>Note</th><th>Media generală</th><th><span className="sr">Acțiuni</span></th></tr></thead>
                <tbody>
                  {shown.map((s) => {
                    const keys = subjectsFor(s.Class, s);
                    const n = keys.reduce((t, k) => t + parseGrades(s[k]).length, 0);
                    const avg = overall(s, keys);
                    return (
                      <tr key={s.IDNP}>
                        <td data-label="Elev"><button className="link-btn" onClick={() => setView(s)}><b>{s.Name} {s.Surname}</b></button><div className="muted small">IDNP {s.IDNP}</div></td>
                        <td data-label="Clasa"><span className="badge">{s.Class}</span></td>
                        <td data-label="Note">{n ? `${n} note` : <span className="muted">fără note</span>}</td>
                        <td data-label="Media generală"><span className={`pill ${tone(avg)}`}>{fmt(avg)}</span></td>
                        <td className="actions">
                          <button className="btn sm" onClick={() => setView(s)}>Vezi</button>
                          <button className="btn sm primary" onClick={() => setForm({ student: s })}>Editează</button>
                          <button className="btn sm danger" onClick={() => remove(s)} aria-label={`Șterge ${s.Name} ${s.Surname}`}>Șterge</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > shown.length && <div className="more"><button className="btn" onClick={() => setLimit(limit + PAGE * 2)}>Arată mai mulți ({filtered.length - shown.length} rămași)</button></div>}
          </>
        ) : (
          <>
            <p className="muted small count">{filtered.length} elevi · mediile se recalculează din notele introduse</p>
            <div className="tbl-wrap scroll-x">
              <table className="tbl med">
                <thead><tr><th className="sticky">Elev</th><th>Cl.</th><th>Media</th>{medKeys.map((k) => <th key={k} title={LABEL[k]}>{LABEL[k]}</th>)}</tr></thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.IDNP}>
                      <td className="sticky"><b>{s.Name} {s.Surname}</b></td>
                      <td>{s.Class}</td>
                      <td><span className={`pill ${tone(s.Medie)}`}>{fmt(s.Medie)}</span></td>
                      {medKeys.map((k) => <td key={k} className={`num ${tone(s[k] && +s[k] ? s[k] : '')}`}>{s[k] && +s[k] ? fmt(s[k]) : '—'}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length > shown.length && <div className="more"><button className="btn" onClick={() => setLimit(limit + PAGE * 2)}>Arată mai mulți ({filtered.length - shown.length} rămași)</button></div>}
          </>
        )}

      {form && <StudentForm student={form.student} semester={semester} defaultClass={cls} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {view && (
        <Modal title="Notele elevului" wide onClose={() => setView(null)}
          footer={<><button className="btn" onClick={() => setView(null)}>Închide</button><button className="btn primary" onClick={() => { setForm({ student: view }); setView(null); }}>Editează</button></>}>
          <StudentCard student={view} semLabel={semLabel} />
        </Modal>
      )}
    </div>
  );
}
