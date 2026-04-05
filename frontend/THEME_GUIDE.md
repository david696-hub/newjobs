# THEME SYSTEM GUIDE

## Overview
This job portal uses a centralized theme system with CSS variables and semantic Tailwind classes for consistent light/dark mode support.

## Theme Structure

### CSS Variables (index.css)
- `--bg`: Main background color
- `--surface`: Card/panel backgrounds
- `--surface-strong`: Solid backgrounds (inputs, buttons)
- `--surface-soft`: Hover/active states
- `--text`: Primary text color
- `--text-secondary`: Secondary/muted text
- `--accent`: Primary brand color (blue)
- `--border`: Border colors
- `--success/danger/warning`: Status colors

### Semantic Tailwind Classes
Use these instead of hardcoded colors:

```jsx
// ✅ GOOD - Semantic classes
<div className="bg-bg-primary text-text-primary">
<input className="ui-input">
<button className="ui-button-primary">

// ❌ BAD - Hardcoded colors
<div className="bg-white text-black">
<input className="bg-gray-100 border-gray-300">
<button className="bg-blue-500">
```

## Component Guidelines

### 1. Backgrounds
- Main pages: `bg-bg-primary`
- Cards/panels: `ui-card` or `ui-panel`
- Hover states: `hover:bg-surface-soft`

### 2. Text Colors
- Primary text: `text-text-primary`
- Secondary text: `text-text-secondary`
- Accent text: `text-accent`
- Status text: `text-success`, `text-danger`, `text-warning`

### 3. Borders
- Default: `border-border`
- Accent: `border-accent`
- Status: `border-success`, `border-danger`

### 4. Buttons
- Primary: `ui-button-primary`
- Secondary: `ui-button-secondary`
- Ghost: `ui-button-ghost`

### 5. Inputs
- Default: `ui-input`
- Error: `ui-input border-danger`
- Success: `ui-input border-success`

### 6. Shadows
- Cards: `shadow-professional`
- Large elements: `shadow-professional-lg`

## Utility Classes

### Pre-built Components
```jsx
// Cards
<div className="ui-card">...</div>
<div className="ui-panel">...</div>

// Forms
<input className="ui-input" />
<button className="ui-button-primary">...</button>

// Layout
<div className="bg-bg-primary min-h-screen">...</div>
```

### Combined Classes
Use `themeUtils.js` for consistent patterns:
```jsx
import { combinedClasses } from '../utils/themeUtils';

<div className={combinedClasses.card}>
<div className={combinedClasses.inputGroup}>
<button className={combinedClasses.buttons.primary}>
```

## Theme Switching

The theme automatically switches based on:
1. User preference in localStorage
2. System preference (prefers-color-scheme)
3. Manual toggle via `useDarkMode()` hook

## Best Practices

### DO:
- Use semantic classes over hardcoded colors
- Test both light and dark modes
- Use utility classes from `themeUtils.js`
- Maintain consistent spacing and borders
- Add hover states for interactive elements

### DON'T:
- Use `bg-white`, `text-black`, `text-gray-*`
- Mix conflicting theme classes
- Hardcode colors in components
- Skip dark mode testing

## Migration Examples

### Before:
```jsx
<div className="bg-white border-gray-200">
  <h2 className="text-gray-900">Title</h2>
  <input className="bg-gray-50 border-gray-300" />
  <button className="bg-blue-500 hover:bg-blue-600">
    Submit
  </button>
</div>
```

### After:
```jsx
<div className="ui-card">
  <h2 className="text-text-primary">Title</h2>
  <input className="ui-input" />
  <button className="ui-button-primary">
    Submit
  </button>
</div>
```

## Color Palette

### Light Mode
- Background: `#f8fafc` (slate-50)
- Surface: `rgba(255, 255, 255, 0.95)`
- Text: `#0f172a` (slate-900)
- Accent: `#3b82f6` (blue-500)

### Dark Mode
- Background: `#0f172a` (slate-900)
- Surface: `rgba(30, 41, 59, 0.95)` (slate-800)
- Text: `#f1f5f9` (slate-100)
- Accent: `#60a5fa` (blue-400)

## Testing

Always test components in both themes:
1. Toggle dark mode in the app
2. Check contrast ratios
3. Verify hover states
4. Test responsive behavior

## Future Enhancements

Consider adding:
- Custom theme colors for branding
- High contrast mode support
- Reduced motion preferences
- System font integration
