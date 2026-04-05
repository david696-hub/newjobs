import React from 'react';

export default function FormField({ label, id, children, hint, className = '' }) {
  return (
    <div className={`mb-4 ${className}`}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium mb-2 ui-muted">
          {label}
        </label>
      )}
      {children}
      {hint && <p className="text-xs ui-muted mt-1">{hint}</p>}
    </div>
  );
}
