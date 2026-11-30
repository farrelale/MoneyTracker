import { render } from 'preact';
import { App } from './app';
import { seedDatabase } from './db/seed';
import { loadTheme, loadFont, applyTheme, applyFont } from './utils/appearance';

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


// Apply theme and font on startup
const savedTheme = loadTheme();
const savedFont = loadFont();

applyTheme(savedTheme);
applyFont(savedFont);

// Listen for system theme changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  const currentTheme = loadTheme();
  if (currentTheme === 'system') {
    applyTheme('system');
  }
});

// Seed (kategori bawaan + pocket Cash) harus selesai sebelum App dibuka,
// agar cek onboarding dan halaman pertama melihat data yang lengkap.
seedDatabase()
  .catch((err) => console.error('Seed gagal:', err))
  .finally(() => {
    render(<App />, document.getElementById('app')!);
  });
