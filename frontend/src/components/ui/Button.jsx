import React from 'react';

export default function Button({ children, variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center rounded-xl font-semibold transition duration-200 ease-in-out focus:outline-none focus:ring-4 focus:ring-blue-200/60 disabled:cursor-not-allowed disabled:opacity-60';
  const variants = {
    primary: 'bg-blue-600 text-white shadow-sm hover:-translate-y-0.5 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400',
    secondary: 'border border-slate-200 bg-white text-slate-700 shadow-sm hover:-translate-y-0.5 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
    danger: 'bg-rose-600 text-white shadow-sm hover:-translate-y-0.5 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400'
  };

  return (
    <button
      className={`${base} ${variants[variant] || variants.primary} ${className}`}
      style={{ padding: '0.75rem 1rem', fontSize: 'var(--font-md)' }}
      {...props}
    >
      {children}
    </button>
  );
}
