import React from 'react';
import { LABEL, average, fmt, subjectsFor, tone } from '../subjects';

const round2 = (x) => Math.round(x * 100) / 100;
// media anuală a unei discipline: media celor două medii semestriale (sau cea existentă)
export function yearAvg(a1, a2) {
  const v = [a1, a2].filter((x) => x !== null && x !== undefined);
  return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
const mean = (list) => { const v = list.filter((x) => x !== null); return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null; };

// Situația anuală: pentru fiecare disciplină media pe Sem. I, Sem. II și anuală
export default function YearCard({ s1, s2 }) {
  const base = s2 || s1;
  const keys = [...new Set([...(s1 ? subjectsFor(s1.Class, s1) : []), ...(s2 ? subjectsFor(s2.Class, s2) : [])])];
  const rows = keys.map((k) => {
    const a1 = s1 ? average(s1[k]) : null;
    const a2 = s2 ? average(s2[k]) : null;
    return { k, a1, a2, an: yearAvg(a1, a2) };
  }).filter((r) => r.a1 !== null || r.a2 !== null);
  const t1 = mean(rows.map((r) => r.a1)), t2 = mean(rows.map((r) => r.a2)), tan = mean(rows.map((r) => r.an));
  const missing = [!s1 && 'Semestrul I', !s2 && 'Semestrul II'].filter(Boolean);

  return (
    <article className="card student year">
      <header className="student-h">
        <div className="avatar" aria-hidden="true">{(base.Name || '?')[0]}{(base.Surname || '')[0]}</div>
        <div className="grow">
          <h2>{base.Name} {base.Surname}</h2>
          <div className="muted small meta"><span>Clasa {base.Class}</span><span>IDNP {base.IDNP}</span><span>Anul școlar</span></div>
        </div>
        <div className={`big-avg ${tone(tan)}`} title="Media anuală"><small>Anuală</small>{fmt(tan)}</div>
      </header>
      {missing.length > 0 && <p className="muted small">Elevul nu figurează încă în {missing.join(' și ')}; media anuală se calculează din datele existente.</p>}
      {rows.length ? (
        <table className="year-tbl">
          <thead><tr><th>Disciplina</th><th>Sem. I</th><th>Sem. II</th><th>Anuală</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <td>{LABEL[r.k]}</td>
                <td><span className={`avg ${tone(r.a1)}`}>{fmt(r.a1)}</span></td>
                <td><span className={`avg ${tone(r.a2)}`}>{fmt(r.a2)}</span></td>
                <td><span className={`avg strong ${tone(r.an)}`}>{fmt(r.an)}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th>Media generală</th><td><b>{fmt(t1)}</b></td><td><b>{fmt(t2)}</b></td><td><span className={`avg strong ${tone(tan)}`}>{fmt(tan)}</span></td></tr></tfoot>
        </table>
      ) : <p className="muted">Încă nu sunt note în acest an școlar.</p>}
    </article>
  );
}
