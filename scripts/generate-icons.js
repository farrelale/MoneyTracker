/**
 * Generate placeholder PWA icons
 * Run with: node scripts/generate-icons.js
 */

import sharp from 'sharp';
import { mkdir } from 'fs/promises';

const sizes = [
  { size: 192, name: 'icon-192.png' },
  { size: 512, name: 'icon-512.png' },
  { size: 512, name: 'icon-512-maskable.png', maskable: true }
];

// SVG with "M" letter and money symbol
const createSVG = (size, maskable = false) => {
  const padding = maskable ? size * 0.15 : 0;
  const innerSize = size - (padding * 2);
  const fontSize = innerSize * 0.6;
  
  return `
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="#10b981"/>
      <text 
        x="50%" 
        y="${50 + (fontSize * 0.1)}%" 
        font-family="Arial, sans-serif" 
        font-size="${fontSize}" 
        font-weight="bold" 
        fill="white" 
        text-anchor="middle" 
        dominant-baseline="middle"
      >M</text>
    </svg>
  `.trim();
};

async function generateIcons() {
  try {
    await mkdir('public', { recursive: true });
    
    for (const { size, name, maskable } of sizes) {
      const svg = createSVG(size, maskable);
      const buffer = Buffer.from(svg);
      
      await sharp(buffer)
        .resize(size, size)
        .png()
        .toFile(`public/${name}`);
      
      console.log(`✓ Generated public/${name}`);
    }
    
    console.log('\n✓ All icons generated successfully!');
    console.log('Note: These are placeholder icons. Final design TBD by user.');
  } catch (error) {
    console.error('Error generating icons:', error);
    process.exit(1);
  }
}

generateIcons();
