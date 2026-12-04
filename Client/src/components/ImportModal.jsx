import React, { useState } from 'react';
import { api } from '../api';
import { Modal, useUI } from './ui.jsx';
import { SUBJECTS } from '../subjects';

// Citește un CSV (separator , ; sau Tab — Excel în limba română salvează cu „;”), cu ghilimele.
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [';', '\t', ','].reduce((best, d) => (first.split(d).length > first.split(best).length ? d : best), ',');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const ALIASES = {
  IDNP: ['idnp', 'cod', 'codpersonal'],
  Name: ['nume', 'name', 'numele', 'familia'],
  Surname: ['prenume', 'surname', 'prenumele'],
  Class: ['clasa', 'class', 'cls'],
};
for (const [k, label] of SUBJECTS) ALIASES[k] = [norm(k), norm(label)];

// Transformă tabelul în elevi + erori pe rânduri (verificare în browser, înainte de trimitere)
export function toStudents(table) {
  if (table.length < 2) return { rows: [], errors: [{ row: 1, reason: 'Fișierul nu are rânduri cu elevi.' }], missing: [] };
  const head = table[0].map(norm);
  const col = {};
  for (const [k, al] of Object.entries(ALIASES)) { const i = head.findIndex((h) => al.includes(h)); if (i >= 0) col[k] = i; }
  const missing = ['IDNP', 'Name', 'Surname', 'Class'].filter((k) => col[k] === undefined);
  if (missing.length) return { rows: [], errors: [], missing };
  const rows = [], errors = [], seen = new Set();
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const s = {};
    for (const [k, idx] of Object.entries(col)) s[k] = String(r[idx] ?? '').trim();
    s.IDNP = s.IDNP.replace(/\s/g, '');
    const cls = s.Class.replace(/^0+(?=\d)/, '');
    let why = '';
    if (!/^\d{13}$/.test(s.IDNP)) why = 'IDNP trebuie să aibă 13 cifre';
    else if (!s.Name || !s.Surname) why = 'lipsește numele sau prenumele';
    else if (!/^\d{1,2}$/.test(cls) || +cls > 12) why = `clasa „${s.Class}” nu e validă`;
    else if (seen.has(s.IDNP)) why = 'IDNP repetat în fișier';
    if (why) { errors.push({ row: line, IDNP: s.IDNP, reason: why }); return; }
    seen.add(s.IDNP);
    rows.push({ ...s, Class: +cls, _line: line });
  });
  return { rows, errors, missing };
}

export function downloadTemplate() {
  const csv = '﻿IDNP;Nume;Prenume;Clasa\n2009001234567;Popescu;Ana;5\n2010007654321;Rusu;Ion;6\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'model-import-elevi.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Fereastra de import: alegere fișier → previzualizare cu erori → import
export default function ImportModal({ semester, onClose, onDone }) {
  const { toast } = useUI();
  const [file, setFile] = useState('');
  const [parsed, setParsed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setResult(null); setFile(f.name);
    if (/\.xlsx?$/i.test(f.name)) { setParsed({ rows: [], errors: [], missing: [], excel: true }); return; }
    setParsed(toStudents(parseCsv(await f.text())));
  };

  const run = async () => {
    setBusy(true);
    try {
      const r = await api('POST', '/import', { semester, rows: parsed.rows.map(({ _line, ...s }) => s) });
      setResult(r);
      toast(`Au fost adăugați ${r.added} elevi.`);
      onDone();
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  };

  const p = parsed;
  return (
    <Modal title={`Import elevi: Semestrul ${semester === '2' ? 'II' : 'I'}`} wide onClose={onClose}
      footer={<>
        <button className="btn" onClick={onClose}>{result ? 'Închide' : 'Renunță'}</button>
        {!result && <button className="btn primary" onClick={run} disabled={busy || !p?.rows.length}>{busy ? 'Se importă…' : p?.rows.length ? `Importă ${p.rows.length} elevi` : 'Importă'}</button>}
      </>}>
      <p className="muted small">Fișier CSV cu coloanele <b>IDNP</b>, <b>Nume</b>, <b>Prenume</b>, <b>Clasa</b> (opțional și coloane cu disciplinele).
        Din Excel: <i>Fișier → Salvare ca → CSV</i>. Elevii care există deja (același IDNP) nu se modifică.</p>
      <div className="import-pick">
        <label className="btn primary">📄 Alege fișierul<input type="file" accept=".csv,.txt,.xlsx,.xls,text/csv" onChange={pick} hidden /></label>
        <button type="button" className="btn" onClick={downloadTemplate}>⬇ Descarcă modelul</button>
        {file && <span className="muted small">{file}</span>}
      </div>

      {p?.excel && <div className="alert warn">Fișierele Excel (.xlsx) trebuie salvate mai întâi ca CSV: în Excel <i>Fișier → Salvare ca → CSV UTF-8</i>.</div>}
      {p?.missing?.length > 0 && <div className="alert bad">Lipsesc coloanele: <b>{p.missing.map((k) => ({ IDNP: 'IDNP', Name: 'Nume', Surname: 'Prenume', Class: 'Clasa' }[k])).join(', ')}</b>. Folosiți modelul.</div>}

      {result ? (
        <div className="alert info">
          ✅ Adăugați: <b>{result.added}</b>{result.existing ? <> · existau deja: <b>{result.existing}</b></> : null}
          {result.errors?.length ? <> · respinși de server: <b>{result.errors.length}</b></> : null}
        </div>
      ) : p && !p.excel && !p.missing?.length && (
        <>
          <p className="small"><b>{p.rows.length}</b> elevi corecți{p.errors.length ? <>, <b className="bad-t">{p.errors.length}</b> rânduri cu erori (vor fi ignorate)</> : null}.</p>
          {p.errors.length > 0 && (
            <ul className="import-errors small">
              {p.errors.slice(0, 50).map((e) => <li key={e.row}>Rândul {e.row}{e.IDNP ? ` (${e.IDNP})` : ''}: {e.reason}</li>)}
              {p.errors.length > 50 && <li>… încă {p.errors.length - 50}</li>}
            </ul>
          )}
          {p.rows.length > 0 && (
            <div className="tbl-wrap import-preview">
              <table className="tbl">
                <thead><tr><th>Rând</th><th>IDNP</th><th>Nume</th><th>Prenume</th><th>Clasa</th></tr></thead>
                <tbody>
                  {p.rows.slice(0, 8).map((s) => <tr key={s.IDNP}><td>{s._line}</td><td>{s.IDNP}</td><td>{s.Name}</td><td>{s.Surname}</td><td>{s.Class}</td></tr>)}
                </tbody>
              </table>
              {p.rows.length > 8 && <p className="muted small">… și încă {p.rows.length - 8}</p>}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
