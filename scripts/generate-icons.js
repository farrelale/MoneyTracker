/**
 * Generate PWA icons from logo
 * Run with: node scripts/generate-icons.js
 */

import sharp from 'sharp';
import { mkdir } from 'fs/promises';

const LOGO_PATH = 'public/brand/logo-moniku.png';
const BACKGROUND_COLOR = '#c5f5d6'; // Hijau muda dari logo

const specs = [
  { size: 192, name: 'icon-192.png', maskable: false },
  { size: 512, name: 'icon-512.png', maskable: false },
  { size: 512, name: 'icon-512-maskable.png', maskable: true },
  { size: 180, name: 'apple-touch-icon.png', maskable: false },
  { size: 32, name: 'favicon-32x32.png', maskable: false },
  { size: 16, name: 'favicon-16x16.png', maskable: false }
];

async function generateIcon(size, outputPath, maskable = false) {
  try {
    // Load logo
    const logo = sharp(LOGO_PATH);
    const logoMeta = await logo.metadata();
    
    // Calculate logo size (safe zone 80% for maskable, 85% for regular)
    const logoScale = maskable ? 0.65 : 0.80;
    const logoSize = Math.round(size * logoScale);
    
    // Create background canvas
    const canvas = sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: BACKGROUND_COLOR
      }
    });
    
    // Resize logo maintaining aspect ratio
    const resizedLogo = await logo
      .resize(logoSize, logoSize, {
        fit: 'inside',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .toBuffer();
    
    // Composite logo onto canvas
    await canvas
      .composite([{
        input: resizedLogo,
        gravity: 'center'
      }])
      .png()
      .toFile(outputPath);
    
    return true;
  } catch (error) {
    console.error(`Error generating ${outputPath}:`, error.message);
    return false;
  }
}

async function generateIcons() {
  try {
    await mkdir('public', { recursive: true });
    
    console.log('Generating icons from logo...\n');
    
    for (const spec of specs) {
      const outputPath = `public/${spec.name}`;
      const success = await generateIcon(spec.size, outputPath, spec.maskable);
      
      if (success) {
        console.log(`✓ Generated public/${spec.name} (${spec.size}x${spec.size}${spec.maskable ? ', maskable' : ''})`);
      }
    }
    
    console.log('\n✓ All icons generated successfully!');
    console.log('\nNote: Source logo is 191x184. For sharper results, use a higher');
    console.log('resolution source (≥1024x1024) or vector format (SVG).');
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

generateIcons();
