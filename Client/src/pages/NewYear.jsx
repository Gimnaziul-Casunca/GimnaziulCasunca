import React, { useCallback, useEffect, useState } from 'react';
import { api, listCache } from '../api';
import { useUI } from '../components/ui.jsx';

const WORD = 'xiaomi14t';
const wordOk = (t) => t.trim().toLowerCase() === WORD; // fără diferență între litere mari și mici (telefonul pune automat majusculă)
const KIND = { finish: 'Finisare an', restore: 'Înainte de restaurare / anulare', clear: 'Înainte de ștergerea tuturor elevilor', promote: 'Înainte de trecerea în clasa următoare' };
const dt = (d) => new Date(d).toLocaleString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function saveJson(name, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Finisarea anului școlar (doar administratorul): export + note șterse + elevii +1 clasă + clasa a 9-a scoasă.
// Fiecare operație poate fi anulată din istoric (datele se readuc exact ca înainte).
export default function NewYear() {
  const { toast, confirm } = useUI();
  const [preview, setPreview] = useState(null);
  const [archives, setArchives] = useState({ loading: true, list: [] });
  const [agree, setAgree] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    api('GET', '/year/preview').then(setPreview).catch(() => setPreview(null));
    api('GET', '/year/archives').then((list) => setArchives({ loading: false, list })).catch((e) => setArchives({ loading: false, list: [], error: e.message }));
  }, []);
  useEffect(() => { load(); }, [load]);
  const changed = () => { listCache.clear(); load(); };

  const download = async (a) => {
    const data = await api('GET', `/year/archives/${a.id}`);
    saveJson(`gimnaziu-export-${new Date(a.createdAt).toISOString().slice(0, 10)}.json`, data);
  };

  const finish = async () => {
    setBusy('finish');
    try {
      const r = await api('POST', '/year/finish');
      toast(r.message);
      setText(''); setAgree(false);
      changed();
    } catch (e) { toast(e.message, 'bad'); }
    setBusy('');
  };

  // copie opțională a datelor actuale (nu se salvează nimic pe server)
  const downloadCurrent = async () => {
    setBusy('backup');
    try { saveJson(`gimnaziu-date-${new Date().toISOString().slice(0, 10)}.json`, await api('GET', '/backup')); }
    catch (e) { toast(e.message, 'bad'); }
    setBusy('');
  };

  const undo = async (a) => {
    const c = a.counts || {};
    const ok = await confirm({
      title: 'Anulează operația',
      text: `Datele se readuc exact ca pe ${dt(a.createdAt)} (Sem. I: ${c.semestrul1 ?? 0} elevi, Sem. II: ${c.semestrul2 ?? 0} elevi, cu toate notele). Ce s-a introdus după această dată se înlocuiește; starea de acum se arhivează automat, deci și anularea poate fi anulată.`,
      ok: 'Readu datele', danger: true,
    });
    if (!ok) return;
    setBusy(a.id);
    try { const r = await api('POST', `/year/archives/${a.id}/undo`); toast(r.message); changed(); }
    catch (e) { toast(e.message, 'bad'); }
    setBusy('');
  };

  const restoreFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { toast('Fișierul nu este un export JSON valid.', 'bad'); return; }
    const n1 = data.semestrul1?.length ?? 0, n2 = data.semestrul2?.length ?? 0;
    const ok = await confirm({
      title: 'Restaurare din fișier',
      text: `Din „${f.name}” se restaurează Sem. I: ${n1} elevi, Sem. II: ${n2} elevi. Toate datele actuale se înlocuiesc (se arhivează automat înainte).`,
      ok: 'Restaurează', danger: true,
    });
    if (!ok) return;
    setBusy('file');
    try { const r = await api('POST', '/year/restore', data); toast(r.message); changed(); }
    catch (err) { toast(err.message, 'bad'); }
    setBusy('');
  };

  const clearAll = async () => {
    const ok = await confirm({ title: 'Șterge toți elevii', text: 'Se șterg toți elevii, notele și mediile din ambele semestre. Datele se arhivează înainte și pot fi readuse din istoric.', ok: 'Șterge tot', danger: true });
    if (!ok) return;
    setBusy('clear');
    try { const r = await api('DELETE', '/cleardata'); toast(r.message); changed(); }
    catch (e) { toast(e.message, 'bad'); }
    setBusy('');
  };

  const p = preview;
  const lastFinish = archives.list.find((a) => a.kind === 'finish' && !a.undoneAt);

  return (
    <div className="narrow year-end">
      <div className="card danger-zone">
        <h1>Finisare an școlar</h1>
        <p className="muted">La finisare:</p>
        <ol className="steps-list">
          <li>Toate <b>notele și mediile se șterg</b> (Semestrul I și II).</li>
          <li>Elevii <b>trec în clasa următoare</b> (+1); elevii clasei a 9-a absolvă și <b>dispar</b> din listă.</li>
        </ol>
        <div className="alert warn small"><b>Datele nu se salvează</b>, iar finisarea <b>nu se poate anula</b>. Dacă doriți totuși o copie a notelor, descărcați-o înainte:
          <div className="mt-s"><button type="button" className="btn sm" onClick={downloadCurrent} disabled={!!busy}>{busy === 'backup' ? 'Se pregătește…' : '⬇ Descarcă datele (opțional)'}</button></div>
        </div>
        {p && (
          <div className="alert info">
            Acum: Sem. I <b>{p.counts.semestrul1}</b> elevi · Sem. II <b>{p.counts.semestrul2}</b> elevi.
            {p.total > 0 && <> După finisare (din Semestrul {p.source === 2 ? 'II' : 'I'}): <b>{p.promoted}</b> elevi trec, <b>{p.graduates}</b> absolvă.</>}
          </div>
        )}
        <label className="check small mb"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> Am înțeles: notele se șterg definitiv și elevii trec în clasa următoare</label>
        <label className="field"><span>Pentru confirmare scrieți <b>{WORD}</b></span>
          <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} disabled={!agree} />
        </label>
        <button className="btn danger-solid block lg" disabled={!agree || !wordOk(text) || !!busy || !p?.total} onClick={finish}>
          {busy === 'finish' ? 'Se finisează…' : '🎓 Finisează anul școlar'}
        </button>
        {p && !p.total && <p className="muted small m0">Nu există elevi: nu e nimic de finisat.</p>}
      </div>

      <div className="card">
        <h2>Istoric și restaurare</h2>
        <p className="muted small">Arhivele existente (ex. înainte de ștergerea tuturor elevilor sau de o restaurare). „Readu datele” revine exact la starea de atunci. Finisarea anului nu creează arhivă.</p>
        {lastFinish && <div className="alert info small">Arhivă de la o finisare anterioară: <b>{dt(lastFinish.createdAt)}</b> ({lastFinish.by}).</div>}
        {archives.loading ? <p className="muted small">Se încarcă…</p>
          : archives.error ? <div className="alert bad">{archives.error}</div>
            : !archives.list.length ? <p className="muted small">Încă nu există arhive.</p>
              : (
                <ul className="archives">
                  {archives.list.map((a) => (
                    <li key={a.id} className={a.undoneAt ? 'undone' : ''}>
                      <div className="grow">
                        <b>{KIND[a.kind] || a.kind}</b> · {dt(a.createdAt)}{a.by ? ` · ${a.by}` : ''}
                        <div className="muted small">Sem. I: {a.counts?.semestrul1 ?? 0} elevi · Sem. II: {a.counts?.semestrul2 ?? 0} elevi
                          {a.undoneAt && <> · <b>anulat</b> pe {dt(a.undoneAt)}{a.undoneBy ? ` (${a.undoneBy})` : ''}</>}</div>
                      </div>
                      <div className="actions">
                        <button className="btn sm" onClick={() => download(a).catch((e) => toast(e.message, 'bad'))}>⬇ Export</button>
                        {!a.undoneAt && <button className="btn sm danger" onClick={() => undo(a)} disabled={!!busy}>{busy === a.id ? 'Se readuc…' : '↶ Readu datele'}</button>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
        <div className="restore-file">
          <label className="btn">{busy === 'file' ? 'Se restaurează…' : '📂 Restaurare din fișier (export JSON)'}<input type="file" accept=".json,application/json" hidden onChange={restoreFile} disabled={!!busy} /></label>
        </div>
      </div>

      <details className="card more-actions">
        <summary>Alte acțiuni</summary>
        <p className="muted small">Șterge toți elevii, notele și mediile (fără trecere în clasa următoare). Se poate anula din istoric.</p>
        <button className="btn danger" onClick={clearAll} disabled={!!busy}>{busy === 'clear' ? 'Se șterge…' : 'Șterge toți elevii'}</button>
      </details>
    </div>
  );
}
