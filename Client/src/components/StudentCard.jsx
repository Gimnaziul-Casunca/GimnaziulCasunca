import React from 'react';
import { LABEL, average, fmt, overall, parseGrades, subjectsFor, tone } from '../subjects';

// Notele unui elev pe discipline: notele ca etichete colorate + media fiecărei discipline
export default function StudentCard({ student, semLabel }) {
  const keys = subjectsFor(student.Class, student);
  const total = overall(student, keys);
  return (
    <article className="card student">
      <header className="student-h">
        <div className="avatar" aria-hidden="true">{(student.Name || '?')[0]}{(student.Surname || '')[0]}</div>
        <div className="grow">
          <h2>{student.Name} {student.Surname}</h2>
          <div className="muted small">Clasa {student.Class} · IDNP {student.IDNP}{semLabel ? ` · ${semLabel}` : ''}</div>
        </div>
        <div className={`big-avg ${tone(total)}`} title="Media generală"><small>Media</small>{fmt(total)}</div>
      </header>
      <ul className="subjects">
        {keys.map((k) => {
          const g = parseGrades(student[k]);
          const a = average(student[k]);
          return (
            <li key={k}>
              <span className="sub-name">{LABEL[k]}</span>
              <span className="grades">{g.length ? g.map((n, i) => <span key={i} className={`grade ${tone(n)}`}>{fmt(n)}</span>) : <span className="muted small">fără note</span>}</span>
              <span className={`avg ${tone(a)}`}>{fmt(a)}</span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
