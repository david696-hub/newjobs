// THEME UTILITIES - Centralized theme management for consistent styling
// This file provides standardized theme classes and utilities for all components

export const themeClasses = {
  // Background colors
  backgrounds: {
    primary: 'bg-bg-primary',
    secondary: 'bg-bg-secondary',
    surface: 'bg-surface',
    surfaceStrong: 'bg-surface-strong',
    surfaceSoft: 'bg-surface-soft',
    card: 'ui-card',
    panel: 'ui-panel',
  },

  // Text colors
  text: {
    primary: 'text-text-primary',
    secondary: 'text-text-secondary',
    muted: 'text-text-secondary',
    accent: 'text-accent',
    success: 'text-success',
    danger: 'text-danger',
    warning: 'text-warning',
  },

  // Border colors
  borders: {
    default: 'border-border',
    accent: 'border-accent',
    success: 'border-success',
    danger: 'border-danger',
  },

  // Button styles
  buttons: {
    primary: 'ui-button-primary',
    secondary: 'ui-button-secondary',
    ghost: 'ui-button-ghost',
  },

  // Input styles
  inputs: {
    default: 'ui-input',
    error: 'ui-input border-danger',
    success: 'ui-input border-success',
  },

  // Shadow utilities
  shadows: {
    small: 'shadow-professional',
    large: 'shadow-professional-lg',
    card: 'shadow-professional',
  },

  // Hover states
  hover: {
    card: 'hover:shadow-professional-lg hover:-translate-y-1',
    button: 'hover:-translate-y-0.5',
    interactive: 'hover:bg-surface-soft',
  },

  // Transition utilities
  transitions: {
    default: 'transition-all duration-200 ease-in-out',
    colors: 'transition-colors duration-200 ease-in-out',
    transform: 'transition-transform duration-200 ease-in-out',
  },
};

// Theme-aware class combinations
export const combinedClasses = {
  // Card components
  card: 'ui-card shadow-professional hover:shadow-professional-lg hover:-translate-y-1',
  panel: 'ui-panel shadow-professional hover:border-accent hover:shadow-professional-lg',
  
  // Form elements
  inputGroup: 'space-y-4',
  label: 'block text-sm font-medium text-text-primary mb-2',
  input: 'ui-input',
  button: 'ui-button-primary',
  
  // Navigation
  navItem: 'text-text-primary hover:text-accent hover:bg-surface-soft rounded-lg px-3 py-2 transition-colors',
  navActive: 'bg-surface-soft text-accent',
  
  // Status indicators
  successBadge: 'bg-success/10 text-success border border-success/20',
  dangerBadge: 'bg-danger/10 text-danger border border-danger/20',
  warningBadge: 'bg-warning/10 text-warning border border-warning/20',
  
  // Interactive elements
  interactive: 'cursor-pointer hover:bg-surface-soft rounded-lg transition-colors',
  clickable: 'cursor-pointer hover:scale-105 transition-transform',
};

// Theme-aware responsive classes
export const responsive = {
  card: 'ui-card p-4 md:p-6',
  container: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
  grid: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4',
};

// Helper function to combine classes safely
export const cn = (...classes) => {
  return classes.filter(Boolean).join(' ');
};

// Theme hook for dynamic class generation
export const useThemeClasses = () => {
  return {
    ...themeClasses,
    ...combinedClasses,
    ...responsive,
    cn,
  };
};

export default themeClasses;
