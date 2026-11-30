/**
 * Check PWA build output
 * Run after build: npm run check:pwa
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const distPath = 'dist';
const manifestPath = join(distPath, 'manifest.webmanifest');
const swPath = join(distPath, 'sw.js');

let hasErrors = false;

function error(msg) {
  console.error(`❌ ${msg}`);
  hasErrors = true;
}

function success(msg) {
  console.log(`✓ ${msg}`);
}

function warn(msg) {
  console.warn(`⚠️  ${msg}`);
}

// Check manifest exists
if (!existsSync(manifestPath)) {
  error('manifest.webmanifest not found in dist/');
} else {
  success('manifest.webmanifest exists');
  
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  
  // Check required fields
  if (!manifest.name || manifest.name !== 'MoniKu') {
    error(`manifest.name should be "MoniKu", got "${manifest.name}"`);
  } else {
    success('manifest.name is correct');
  }
  
  if (!manifest.short_name || manifest.short_name !== 'MoniKu') {
    error(`manifest.short_name should be "MoniKu", got "${manifest.short_name}"`);
  } else {
    success('manifest.short_name is correct');
  }
  
  if (!manifest.start_url || manifest.start_url !== '/MoneyTracker/') {
    error(`manifest.start_url should be "/MoneyTracker/", got "${manifest.start_url}"`);
  } else {
    success('manifest.start_url is correct');
  }
  
  if (!manifest.scope || manifest.scope !== '/MoneyTracker/') {
    error(`manifest.scope should be "/MoneyTracker/", got "${manifest.scope}"`);
  } else {
    success('manifest.scope is correct');
  }
  
  if (manifest.display !== 'standalone') {
    error(`manifest.display should be "standalone", got "${manifest.display}"`);
  } else {
    success('manifest.display is correct');
  }
  
  if (manifest.orientation !== 'portrait') {
    warn(`manifest.orientation is "${manifest.orientation}", expected "portrait"`);
  } else {
    success('manifest.orientation is correct');
  }
  
  if (manifest.lang !== 'id') {
    warn(`manifest.lang is "${manifest.lang}", expected "id"`);
  } else {
    success('manifest.lang is correct');
  }
  
  // Check icons
  if (!manifest.icons || manifest.icons.length === 0) {
    error('manifest.icons is empty');
  } else {
    success(`manifest has ${manifest.icons.length} icons`);
    
    const has192 = manifest.icons.some(icon => icon.sizes === '192x192');
    const has512 = manifest.icons.some(icon => icon.sizes === '512x512');
    const hasMaskable = manifest.icons.some(icon => icon.purpose === 'maskable');
    
    if (!has192) error('Missing 192x192 icon');
    else success('Has 192x192 icon');
    
    if (!has512) error('Missing 512x512 icon');
    else success('Has 512x512 icon');
    
    if (!hasMaskable) warn('No maskable icon found');
    else success('Has maskable icon');
  }
}

// Check service worker
if (!existsSync(swPath)) {
  error('sw.js not found in dist/');
} else {
  success('sw.js exists');
  
  const swContent = readFileSync(swPath, 'utf-8');
  
  // Check for precaching
  if (!swContent.includes('precache') && !swContent.includes('self.__WB_MANIFEST')) {
    warn('Service worker may not have precaching configured');
  } else {
    success('Service worker has precaching');
  }
  
  // Check that Gemini API is not cached
  if (swContent.includes('generativelanguage.googleapis.com') && swContent.includes('CacheFirst')) {
    error('Gemini API should NOT be cached (use NetworkOnly)');
  } else {
    success('Gemini API is not aggressively cached');
  }
}

// Check for critical assets
const criticalFiles = [
  'index.html',
  '404.html'
];

criticalFiles.forEach(file => {
  const filePath = join(distPath, file);
  if (!existsSync(filePath)) {
    if (file === '404.html') {
      warn(`${file} not found - SPA routing may not work on GitHub Pages refresh`);
    } else {
      error(`${file} not found in dist/`);
    }
  } else {
    success(`${file} exists`);
  }
});

// Check icons exist
const iconFiles = [
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png'
];

iconFiles.forEach(file => {
  const filePath = join(distPath, file);
  if (!existsSync(filePath)) {
    error(`${file} not found in dist/`);
  } else {
    success(`${file} exists`);
  }
});

console.log('\n' + '='.repeat(50));
if (hasErrors) {
  console.error('\n❌ PWA check FAILED. Fix errors above.');
  process.exit(1);
} else {
  console.log('\n✅ PWA check PASSED!');
  console.log('\nNote: Placeholder icons in use. Final design TBD.');
  process.exit(0);
}
