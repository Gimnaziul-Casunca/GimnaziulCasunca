import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useUI } from '../components/ui.jsx';

const WORD = 'AN NOU';

function saveJson(name, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Începutul anului școlar: se șterg elevii și notele ambelor semestre (doar administratorul).
// Ștergerea devine posibilă abia după descărcarea copiei de siguranță (sau o renunțare explicită).
export default function NewYear() {
  const { toast } = useUI();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState(null); // { name, counts }
  const [backupBusy, setBackupBusy] = useState(false);
  const [skip, setSkip] = useState(false);
  const [mode, setMode] = useState('promote'); // 'promote' = trecere în clasa următoare, 'clear' = ștergere completă
  const [preview, setPreview] = useState(null);
  const loadPreview = () => api('GET', '/promote/preview').then(setPreview).catch(() => setPreview(null));
  useEffect(() => { loadPreview(); }, []);

  const download = async () => {
    setBackupBusy(true);
    try {
      const data = await api('GET', '/backup');
      const name = `gimnaziu-backup-${new Date().toISOString().slice(0, 10)}.json`;
      saveJson(name, data);
      setBackup({ name, counts: data.counts });
      toast('Copia de siguranță a fost descărcată.');
    } catch (e) { toast(e.message, 'bad'); }
    setBackupBusy(false);
  };

  const run = async () => {
    setBusy(true);
    try {
      if (mode === 'promote') { const r = await api('POST', '/promote'); toast(r.message); }
      else { await api('DELETE', '/cleardata'); toast('Datele anului școlar au fost șterse.'); }
      setText(''); loadPreview();
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  };

  const ready = !!backup || skip;
  const c = backup?.counts;

  return (
    <div className="narrow">
      <div className="card danger-zone">
        <h1>An școlar nou</h1>
        <div className="alert warn"><b>Atenție, acțiunea nu poate fi anulată.</b> Notele și mediile din <b>ambele semestre</b> se șterg.</div>

        <section className="step">
          <h3><span className="step-n">1</span> Descărcați copia de siguranță</h3>
          <p className="muted small">Un fișier JSON cu toți elevii, notele și mediile ambelor semestre. Păstrați-l pe calculator sau pe un stick.</p>
          <button className="btn primary" onClick={download} disabled={backupBusy}>{backupBusy ? 'Se pregătește…' : backup ? '⬇ Descarcă din nou' : '⬇ Descarcă backup'}</button>
          {backup && (
            <div className="alert info">
              ✅ Salvat: <b>{backup.name}</b>
              {c && <> · Sem. I: {c.semestrul1} elevi · Sem. II: {c.semestrul2} elevi · medii: {c.medii1 + c.medii2}</>}
            </div>
          )}
          {!backup && (
            <label className="check small skip-backup"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Nu am nevoie de copie de siguranță</label>
          )}
        </section>

        <section className={`step ${ready ? '' : 'disabled'}`} aria-disabled={!ready}>
          <h3><span className="step-n">2</span> Alegeți ce se întâmplă cu elevii</h3>
          <div className="choice" role="radiogroup" aria-label="Acțiune">
            <label className={`choice-opt ${mode === 'promote' ? 'on' : ''}`}>
              <input type="radio" name="mode" checked={mode === 'promote'} onChange={() => setMode('promote')} disabled={!ready} />
              <span><b>Trec în clasa următoare</b> (recomandat)<br />
                <small className="muted">Clasa crește cu 1, notele se golesc, absolvenții clasei a 9-a sunt scoși.
                  {preview && <> Din Semestrul {preview.source === 2 ? 'II' : 'I'}: <b>{preview.promoted}</b> elevi trec, <b>{preview.graduates}</b> absolvă.</>}</small></span>
            </label>
            <label className={`choice-opt ${mode === 'clear' ? 'on' : ''}`}>
              <input type="radio" name="mode" checked={mode === 'clear'} onChange={() => setMode('clear')} disabled={!ready} />
              <span><b>Șterg toți elevii</b><br /><small className="muted">Catalogul rămâne gol; elevii se introduc din nou.</small></span>
            </label>
          </div>
          <label className="field"><span>Pentru confirmare scrieți <b>{WORD}</b></span>
            <input value={text} onChange={(e) => setText(e.target.value.toUpperCase())} autoComplete="off" disabled={!ready} />
          </label>
          <button className="btn danger-solid block" disabled={!ready || text !== WORD || busy} onClick={run}>{busy ? 'Se procesează…' : mode === 'promote' ? 'Trece elevii în clasa următoare' : 'Șterge datele anului școlar'}</button>
          {!ready && <p className="muted small m0">Descărcați mai întâi copia de siguranță.</p>}
        </section>
      </div>
    </div>
  );
}
