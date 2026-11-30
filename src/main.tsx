import { render } from 'preact';
import { App } from './app';
import { seedDatabase } from './db/seed';

// Inter (default)
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';

// Plus Jakarta Sans
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';

// Montserrat
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';

import './styles/main.css';

// Initialize database dengan seed data
seedDatabase().then(() => {
  console.log('Database initialized');
});

// Apply theme
const savedTheme = localStorage.getItem('theme') || 'system';
applyTheme(savedTheme);

// Apply font
const savedFont = localStorage.getItem('font') || 'inter';
applyFont(savedFont);

function applyTheme(theme: string) {
  const root = document.documentElement;
  
  // Remove all theme classes
  root.classList.remove('theme-dark');
  root.removeAttribute('data-theme');
  
  if (theme === 'system') {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (isDark) {
      root.classList.add('theme-dark');
    }
  } else if (theme === 'light') {
    // Light is default, no class needed
  } else if (theme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else {
    // emerald, rose-pine, amoled
    root.setAttribute('data-theme', theme);
  }
  
  // Update meta theme-color
  updateThemeColor(theme);
}

function applyFont(font: string) {
  const fontMap: Record<string, string> = {
    'inter': 'Inter',
    'plus-jakarta-sans': '"Plus Jakarta Sans"',
    'montserrat': 'Montserrat'
  };
  
  const fontFamily = fontMap[font] || fontMap['inter'];
  document.documentElement.style.setProperty('--font-family', fontFamily);
}

function updateThemeColor(theme: string) {
  const themeColors: Record<string, string> = {
    'light': '#ffffff',
    'dark': '#1f2937',
    'system': window.matchMedia('(prefers-color-scheme: dark)').matches ? '#1f2937' : '#ffffff',
    'emerald': '#ecfdf5',
    'rose-pine': '#191724',
    'amoled': '#000000'
  };
  
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', themeColors[theme] || themeColors['light']);
  }
}

// Listen for system theme changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'system' || !savedTheme) {
    applyTheme('system');
  }
});

render(<App />, document.getElementById('app')!);
