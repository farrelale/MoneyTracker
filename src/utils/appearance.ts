/**
 * Utility functions for appearance (theme and font) management
 * Extracted for testability
 */

export type Theme = 'system' | 'light' | 'dark' | 'emerald' | 'rose-pine' | 'amoled';
export type Font = 'inter' | 'plus-jakarta-sans' | 'montserrat';

const DEFAULT_THEME: Theme = 'system';
const DEFAULT_FONT: Font = 'inter';

const THEME_COLOR_MAP: Record<Theme, string> = {
  'light': '#ffffff',
  'dark': '#1f2937',
  'system': '#ffffff', // Will be computed dynamically
  'emerald': '#ecfdf5',
  'rose-pine': '#191724',
  'amoled': '#000000'
};

const FONT_FAMILY_MAP: Record<Font, string> = {
  'inter': 'Inter',
  'plus-jakarta-sans': '"Plus Jakarta Sans"',
  'montserrat': 'Montserrat'
};

/**
 * Load saved theme from localStorage, fallback to default
 */
export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem('theme');
    if (saved && isValidTheme(saved)) {
      return saved as Theme;
    }
  } catch (err) {
    console.error('Error loading theme:', err);
  }
  return DEFAULT_THEME;
}

/**
 * Load saved font from localStorage, fallback to default
 */
export function loadFont(): Font {
  try {
    const saved = localStorage.getItem('font');
    if (saved && isValidFont(saved)) {
      return saved as Font;
    }
  } catch (err) {
    console.error('Error loading font:', err);
  }
  return DEFAULT_FONT;
}

/**
 * Validate theme value
 */
export function isValidTheme(value: string): boolean {
  return ['system', 'light', 'dark', 'emerald', 'rose-pine', 'amoled'].includes(value);
}

/**
 * Validate font value
 */
export function isValidFont(value: string): boolean {
  return ['inter', 'plus-jakarta-sans', 'montserrat'].includes(value);
}

/**
 * Apply theme to document root
 */
export function applyTheme(theme: Theme): void {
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

/**
 * Apply font to document root
 */
export function applyFont(font: Font): void {
  const fontFamily = FONT_FAMILY_MAP[font] || FONT_FAMILY_MAP[DEFAULT_FONT];
  document.documentElement.style.setProperty('--font-family', fontFamily);
}

/**
 * Update meta theme-color based on current theme
 */
export function updateThemeColor(theme: Theme): void {
  let color = THEME_COLOR_MAP[theme];
  
  // For system theme, check actual dark mode preference
  if (theme === 'system') {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    color = isDark ? THEME_COLOR_MAP.dark : THEME_COLOR_MAP.light;
  }
  
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', color);
  }
}

/**
 * Save theme to localStorage
 */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem('theme', theme);
  } catch (err) {
    console.error('Error saving theme:', err);
  }
}

/**
 * Save font to localStorage
 */
export function saveFont(font: Font): void {
  try {
    localStorage.setItem('font', font);
  } catch (err) {
    console.error('Error saving font:', err);
  }
}
