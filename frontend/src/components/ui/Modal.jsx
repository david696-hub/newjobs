import React from 'react';

export default function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose}></div>
      <div
        className="ui-card z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto"
        style={{ color: 'var(--text)', padding: 'var(--space-lg)' }}
      >
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-200/70 pb-4 dark:border-slate-700/80">
          <div>
            <h3 className="text-xl font-bold tracking-tight">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
