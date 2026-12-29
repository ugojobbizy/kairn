import React from 'react';
import { Link } from 'react-router-dom';

// Fil d'Ariane des pages leads (sorti de lead-page.jsx le 29/12/2026 pour servir sans charger tout le gabarit).
export function Fil({ items }) {
  return (
    <nav className="ld-fil" aria-label="Fil d’Ariane">
      <ol>
        {items.map(([label, to], i) => (
          <li key={label}>{to && i < items.length - 1 ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
