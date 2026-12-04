import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, listCache, sem } from '../api';
import { Empty, Modal, Segmented, Spinner, useUI } from '../components/ui.jsx';
import StudentCard from '../components/StudentCard.jsx';
import StudentForm from '../components/StudentForm.jsx';
import ImportModal from '../components/ImportModal.jsx';
import PrintSheet, { PrintButton } from '../components/PrintSheet.jsx';
import { CLASSES, LABEL, SUBJECTS, average, fmt, formatGrades, overall, parseGrades, subjectsFor, tone } from '../subjects';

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
  const [subj, setSubj] = useState(() => localStorage.getItem('gc_subj') || '');
  const [sort, setSort] = useState(() => localStorage.getItem('gc_sort') || '');
  const [tab, setTab] = useState('elevi');
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [data, setData] = useState({ loading: true, list: [], error: '' });
  const [limit, setLimit] = useState(PAGE);
  const [form, setForm] = useState(null); // { student } sau { student: null } pentru elev nou
  const [view, setView] = useState(null);
  const [medBusy, setMedBusy] = useState(false);
  const [showFilters, setShowFilters] = useState(false); // pe telefon filtrele sunt pliate
  const semLabel = semester === '2' ? 'Semestrul II' : 'Semestrul I';

  useEffect(() => {
    localStorage.setItem('gc_sem', semester); localStorage.setItem('gc_cls', cls);
    localStorage.setItem('gc_subj', subj); localStorage.setItem('gc_sort', sort);
  }, [semester, cls, subj, sort]);

  // disciplinele disponibile: ale clasei alese sau toate
  const subjOptions = useMemo(() => (cls === '' ? SUBJECTS.map(([k]) => k) : subjectsFor(cls)), [cls]);
  useEffect(() => { if (subj && !subjOptions.includes(subj)) setSubj(''); }, [subj, subjOptions]);

  const load = useCallback(async () => {
    const key = `${tab}|${semester}|${cls}`;
    const cached = listCache.get(key);
    // lista deja încărcată apare imediat; se actualizează în fundal (fără ecran gol)
    if (cached) setData({ loading: false, refreshing: true, list: cached, error: '' });
    else setData((d) => ({ ...d, loading: !d.list.length || d.key !== key, refreshing: true, error: '' }));
    try {
      const base = tab === 'medii' ? sem(semester, '/getclassmed') : sem(semester, '/getclass');
      const res = await api('GET', `${base}?class=${encodeURIComponent(cls)}`);
      const list = Array.isArray(res) ? res : [];
      listCache.set(key, list);
      setData({ key, loading: false, refreshing: false, list, error: '' });
    } catch (e) {
      setData((d) => (cached ? { ...d, refreshing: false } : { key, loading: false, refreshing: false, list: [], error: e.message }));
      if (cached) toast(e.message, 'bad');
    }
  }, [semester, cls, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); setLimit(PAGE); }, [load]);

  // media unui rând: la disciplina aleasă sau media generală
  const rowAvg = useCallback((s) => {
    if (tab === 'medii') { const v = subj ? s[subj] : s.Medie; return v && +v ? +v : null; }
    return subj ? average(s[subj]) : overall(s, subjectsFor(s.Class, s));
  }, [tab, subj]);

  const filtered = useMemo(() => {
    const nq = norm(query.trim());
    let list = nq ? data.list.filter((s) => norm(`${s.Name} ${s.Surname} ${s.Surname} ${s.Name} ${s.IDNP}`).includes(nq)) : data.list;
    if (subj) list = list.filter((s) => subjectsFor(s.Class, s).includes(subj) || (s[subj] && +s[subj]));
    if (sort === 'name') list = [...list].sort((a, b) => `${a.Name} ${a.Surname}`.localeCompare(`${b.Name} ${b.Surname}`, 'ro'));
    else if (sort === 'desc' || sort === 'asc') {
      const dir = sort === 'desc' ? -1 : 1;
      list = [...list].sort((a, b) => {
        const x = rowAvg(a), y = rowAvg(b);
        if (x === null) return y === null ? 0 : 1; // fără medie la final
        if (y === null) return -1;
        return (x - y) * dir;
      });
    }
    return list;
  }, [data.list, query, subj, sort, rowAvg]);

  // media grupului filtrat la disciplina aleasă
  const subjAvg = useMemo(() => {
    if (!subj) return null;
    const v = filtered.map(rowAvg).filter((x) => x !== null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
  }, [subj, filtered, rowAvg]);
  const shown = filtered.slice(0, limit);

  const remove = async (s) => {
    const ok = await confirm({ title: 'Șterge elevul', text: `Ștergeți elevul ${s.Name} ${s.Surname} (clasa ${s.Class}) din ${semLabel}? Notele lui se pierd.`, ok: 'Șterge', danger: true });
    if (!ok) return;
    try { await api('DELETE', `${sem(semester, '/delstud')}/${s.IDNP}`); toast('Elevul a fost șters.'); load(); }
    catch (e) { toast(e.message, 'bad'); }
  };
  const [copyBusy, setCopyBusy] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const copyFromSem1 = async () => {
    const ok = await confirm({
      title: 'Copiază elevii din Semestrul I',
      text: 'Toți elevii din Semestrul I (IDNP, nume, prenume, clasă) vor fi adăugați în Semestrul II, fără note. Elevii care există deja în Semestrul II nu se modifică.',
      ok: 'Copiază elevii',
    });
    if (!ok) return;
    setCopyBusy(true);
    try {
      const r = await api('POST', '/copysem');
      if (r.message) toast(r.message, 'bad');
      else toast(`Au fost copiați ${r.copied} elevi${r.skipped ? ` (${r.skipped} existau deja în Semestrul II)` : ''}.`);
      await load();
    } catch (e) { toast(e.message, 'bad'); }
    setCopyBusy(false);
  };
  const recompute = async () => {
    setMedBusy(true);
    try { const r = await api('GET', sem(semester, '/newmed')); toast(`Mediile au fost recalculate (${r.updated} elevi).`); await load(); }
    catch (e) { toast(e.message, 'bad'); }
    setMedBusy(false);
  };
  const exportCsv = () => {
    const keys = subj ? [subj] : SUBJECTS.map(([k]) => k);
    const last = subj ? `Media ${LABEL[subj]}` : 'Media generală';
    const rows = [['IDNP', 'Nume', 'Prenume', 'Clasa', ...keys.map((k) => LABEL[k]), last]];
    for (const s of filtered) rows.push([s.IDNP, s.Name, s.Surname, s.Class, ...keys.map((k) => (tab === 'medii' ? s[k] || '' : formatGrades(s[k]))), rowAvg(s) ?? '']);
    download(`${tab === 'medii' ? 'medii' : 'note'}_sem${semester}${cls !== '' ? '_clasa' + cls : ''}${subj ? '_' + subj : ''}.csv`, rows);
  };

  const medKeys = useMemo(() => (subj ? [subj] : SUBJECTS.map(([k]) => k).filter((k) => filtered.some((s) => s[k] && +s[k]))), [filtered, subj]);

  return (
    <div className="page">
      <div className="page-h">
        <div>
          <h1>Administrare</h1>
          <p className="muted small m0">Bun venit, {user.username}. Datele afișate: <b>{semLabel}</b>{cls !== '' ? `, clasa ${cls}` : ', toate clasele'}{subj ? <>, disciplina <b>{LABEL[subj]}</b></> : ''}.</p>
        </div>
        <button className="btn accent hide-mobile" onClick={() => setForm({ student: null })}>+ Adaugă elev</button>
      </div>

      <div className={`toolbar card ${showFilters ? 'open' : ''}`}>
        <button type="button" className="filters-toggle" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          <span>⚙ Filtre</span>
          <span className="filters-sum">{semester === '2' ? 'Sem. II' : 'Sem. I'} · {cls !== '' ? `Clasa ${cls}` : 'Toate clasele'}{subj ? ` · ${LABEL[subj]}` : ''}</span>
          <span aria-hidden="true" className="chev">▾</span>
        </button>
        <Segmented label="Semestrul" value={semester} onChange={setSemester} options={[['1', 'Sem. I'], ['2', 'Sem. II']]} />
        <label className="field inline"><span>Clasa</span>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">Toate clasele</option>
            {CLASSES.map((c) => <option key={c} value={c}>Clasa {c}</option>)}
          </select>
        </label>
        <label className="field inline"><span>Disciplina</span>
          <select value={subj} onChange={(e) => setSubj(e.target.value)}>
            <option value="">Toate disciplinele</option>
            {subjOptions.map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
          </select>
        </label>
        <label className="field inline"><span>Sortare</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Implicit</option>
            <option value="name">Alfabetic</option>
            <option value="desc">Media ↓ (cele mai mari)</option>
            <option value="asc">Media ↑ (cele mai mici)</option>
          </select>
        </label>
        {subj && <button className="btn sm" onClick={() => setSubj('')}>✕ Toate disciplinele</button>}
        <input type="search" className="grow always" placeholder="Caută după nume sau IDNP…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Caută elev" />
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'elevi'} className={tab === 'elevi' ? 'on' : ''} onClick={() => setTab('elevi')}>Elevi și note</button>
        <button role="tab" aria-selected={tab === 'medii'} className={tab === 'medii' ? 'on' : ''} onClick={() => setTab('medii')}>Medii</button>
        <span className="grow" />
        {tab === 'elevi' && semester === '2' && <button className="btn sm" onClick={copyFromSem1} disabled={copyBusy}>{copyBusy ? 'Se copiază…' : '⇢ Copiază elevii din Sem. I'}</button>}
        {tab === 'elevi' && <button className="btn sm" onClick={() => setShowImport(true)}>⬆ Import CSV</button>}
        {tab === 'medii' && <button className="btn sm primary" onClick={recompute} disabled={medBusy}>{medBusy ? 'Se calculează…' : '↻ Recalculează mediile'}</button>}
        <button className="btn sm" onClick={exportCsv} disabled={!filtered.length}>⬇ Export CSV</button>
      </div>

      {data.loading ? <Spinner /> : data.error ? <div className="alert bad">{data.error} <button className="btn sm" onClick={load}>Reîncearcă</button></div>
        : !filtered.length ? (
          <Empty icon={query ? '🔎' : '🎒'} title={query ? 'Niciun elev găsit' : tab === 'medii' ? 'Nu sunt medii calculate' : 'Nu există elevi'}>
            {query ? <p>Încercați alt nume sau IDNP.</p>
              : tab === 'medii' ? <p>Apăsați „Recalculează mediile” ca să le calculați din notele {semLabel.toLowerCase().replace('semestrul', 'semestrului')}.</p>
                : <><p>Adăugați primul elev în {semLabel}{cls !== '' ? `, clasa ${cls}` : ''}{semester === '2' ? ' sau copiați elevii din Semestrul I' : ''}.</p>
                  <div className="row" style={{ justifyContent: 'center' }}>
                    {semester === '2' && <button className="btn primary" onClick={copyFromSem1} disabled={copyBusy}>{copyBusy ? 'Se copiază…' : '⇢ Copiază elevii din Semestrul I'}</button>}
                    <button className="btn" onClick={() => setShowImport(true)}>⬆ Import din CSV / Excel</button>
                    <button className="btn accent" onClick={() => setForm({ student: null })}>+ Adaugă elev</button>
                  </div></>}
          </Empty>
        ) : tab === 'elevi' ? (
          <>
            <p className="muted small count">{filtered.length} elevi{filtered.length > shown.length ? ` · afișați ${shown.length}` : ''}{data.refreshing ? ' · se actualizează…' : ''}{subj ? <> · media la {LABEL[subj]}: <span className={`pill ${tone(subjAvg)}`}>{fmt(subjAvg)}</span></> : ''}</p>
            <div className="tbl-wrap">
              <table className="tbl cards-mobile">
                <thead><tr><th>Elev</th><th>Clasa</th><th>{subj ? `Note · ${LABEL[subj]}` : 'Note'}</th><th>{subj ? `Media · ${LABEL[subj]}` : 'Media generală'}</th><th><span className="sr">Acțiuni</span></th></tr></thead>
                <tbody>
                  {shown.map((s) => {
                    const keys = subjectsFor(s.Class, s);
                    const n = keys.reduce((t, k) => t + parseGrades(s[k]).length, 0);
                    const avg = rowAvg(s);
                    const g = subj ? parseGrades(s[subj]) : null;
                    return (
                      <tr key={s.IDNP}>
                        <td data-label="Elev"><button className="link-btn" onClick={() => setView(s)}><b>{s.Name} {s.Surname}</b></button><div className="muted small">IDNP {s.IDNP}</div></td>
                        <td data-label="Clasa"><span className="badge">{s.Class}</span></td>
                        <td data-label={subj ? LABEL[subj] : 'Note'}>
                          {subj
                            ? (g.length ? <span className="grades">{g.map((x, i) => <React.Fragment key={i}>{i > 0 && <span className="sep">,</span>}<span className={`grade ${tone(x)}`}>{fmt(x)}</span></React.Fragment>)}</span> : <span className="muted">fără note</span>)
                            : (n ? `${n} note` : <span className="muted">fără note</span>)}
                        </td>
                        <td data-label={subj ? 'Media' : 'Media generală'}><span className={`pill ${tone(avg)}`}>{fmt(avg)}</span></td>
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
            <p className="muted small count">{filtered.length} elevi · mediile se recalculează din notele introduse{subj ? <> · media la {LABEL[subj]}: <span className={`pill ${tone(subjAvg)}`}>{fmt(subjAvg)}</span></> : ''}</p>
            <div className="tbl-wrap scroll-x">
              <table className="tbl med">
                <thead><tr><th className="sticky">Elev</th><th>Cl.</th><th>{subj ? 'Media gen.' : 'Media'}</th>{medKeys.map((k) => <th key={k} title={LABEL[k]}>{LABEL[k]}</th>)}</tr></thead>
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

      {showImport && <ImportModal semester={semester} onClose={() => setShowImport(false)} onDone={load} />}
      <button className="fab" onClick={() => setForm({ student: null })} aria-label="Adaugă elev">+</button>

      {form && <StudentForm student={form.student} semester={semester} defaultClass={cls} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {view && (
        <Modal title="Notele elevului" wide onClose={() => setView(null)}
          footer={<><button className="btn" onClick={() => setView(null)}>Închide</button><PrintButton className="btn" /><button className="btn primary" onClick={() => { setForm({ student: view }); setView(null); }}>Editează</button></>}>
          <PrintSheet title={`Notele, ${semLabel}`}><StudentCard student={view} semLabel={semLabel} /></PrintSheet>
        </Modal>
      )}
    </div>
  );
}
