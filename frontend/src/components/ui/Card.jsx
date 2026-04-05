import React from 'react';

export default function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`ui-card ${className}`}
      style={{ color: 'var(--text)', padding: 'var(--space-lg)' }}
      {...props}
    >
      {children}
    </div>
  );
}
