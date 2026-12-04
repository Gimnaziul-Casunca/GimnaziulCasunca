import React, { useState } from 'react';
import { api } from '../api';
import { useUI } from '../components/ui.jsx';

const WORD = 'AN NOU';

// Începutul anului școlar: se șterg elevii și notele ambelor semestre (doar administratorul)
export default function NewYear() {
  const { toast } = useUI();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await api('DELETE', '/cleardata'); toast('Datele anului școlar au fost șterse.'); setText(''); }
    catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  };
  return (
    <div className="narrow">
      <div className="card danger-zone">
        <h1>An școlar nou</h1>
        <div className="alert warn"><b>Atenție, acțiunea nu poate fi anulată.</b> Se șterg toți elevii, notele și mediile din <b>ambele semestre</b>. Exportați datele înainte, dacă aveți nevoie de ele.</div>
        <label className="field"><span>Pentru confirmare scrieți <b>{WORD}</b></span>
          <input value={text} onChange={(e) => setText(e.target.value.toUpperCase())} autoComplete="off" />
        </label>
        <button className="btn danger-solid block" disabled={text !== WORD || busy} onClick={run}>{busy ? 'Se șterge…' : 'Șterge datele anului școlar'}</button>
      </div>
    </div>
  );
}
