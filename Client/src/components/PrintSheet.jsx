import React from 'react';

// Zona care se tipărește (fișa elevului); restul paginii e ascuns la tipărire (vezi @media print)
export default function PrintSheet({ title = 'Fișa elevului', children }) {
  return (
    <div className="print-sheet">
      <div className="print-only print-head">
        <img src="/logo.png" alt="" width="44" height="44" />
        <div>
          <b>Gimnaziul Cașunca</b>
          <div>{title} · {new Date().toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
      </div>
      {children}
      <p className="print-only print-foot">Document generat de pe site-ul gimnaziului. Informativ: situația oficială este cea din catalog.</p>
    </div>
  );
}

export const PrintButton = ({ className = 'btn sm' }) => (
  <button type="button" className={`${className} no-print`} onClick={() => window.print()}>🖨 Tipărește / PDF</button>
);
