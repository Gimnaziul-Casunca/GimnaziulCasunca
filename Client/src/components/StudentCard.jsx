import React from 'react';
import { LABEL, average, fmt, overall, parseGrades, subjectsFor, tone } from '../subjects';

// Notele unui elev pe discipline: notele ca etichete colorate + media fiecărei discipline
export default function StudentCard({ student, semLabel }) {
  const keys = subjectsFor(student.Class, student);
  const total = overall(student, keys);
  const graded = keys.filter((k) => parseGrades(student[k]).length);
  const empty = keys.filter((k) => !parseGrades(student[k]).length);
  return (
    <article className="card student">
      <header className="student-h">
        <div className="avatar" aria-hidden="true">{(student.Name || '?')[0]}{(student.Surname || '')[0]}</div>
        <div className="grow">
          <h2>{student.Name} {student.Surname}</h2>
          <div className="muted small meta"><span>Clasa {student.Class}</span><span>IDNP {student.IDNP}</span>{semLabel && <span>{semLabel}</span>}</div>
        </div>
        <div className={`big-avg ${tone(total)}`} title="Media generală"><small>Media</small>{fmt(total)}</div>
      </header>
      <ul className="subjects">
        {graded.map((k) => {
          const g = parseGrades(student[k]);
          const a = average(student[k]);
          return (
            <li key={k}>
              <span className="sub-name">{LABEL[k]}</span>
              <span className="grades">{g.length ? g.map((n, i) => <React.Fragment key={i}>{i > 0 && <span className="sep">,</span>}<span className={`grade ${tone(n)}`}>{fmt(n)}</span></React.Fragment>) : <span className="muted small">fără note</span>}</span>
              <span className={`avg ${tone(a)}`}>{fmt(a)}</span>
            </li>
          );
        })}
        {!graded.length && <li className="no-grades"><span className="muted">Încă nu sunt note în acest semestru.</span></li>}
      </ul>
      {graded.length > 0 && empty.length > 0 && (
        <p className="muted small empty-subjects"><b>Fără note încă:</b> {empty.map((k) => LABEL[k]).join(', ')}</p>
      )}
    </article>
  );
}
