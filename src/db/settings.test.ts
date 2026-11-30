import { describe, it, expect, beforeEach } from 'vitest';
import { db } from './schema';

describe('Settings Database', () => {
  beforeEach(async () => {
    await db.settings.clear();
  });

  it('should save and retrieve currency setting', async () => {
    const currency = 'USD';
    
    await db.settings.put({
      key: 'currency',
      value: JSON.stringify(currency),
      updatedAt: Date.now()
    });
    
    const retrieved = await db.settings.get('currency');
    expect(retrieved).toBeDefined();
    expect(JSON.parse(retrieved!.value)).toBe(currency);
  });

  it('should save and retrieve periodStartDay setting', async () => {
    const day = 15;
    
    await db.settings.put({
      key: 'periodStartDay',
      value: JSON.stringify(day),
      updatedAt: Date.now()
    });
    
    const retrieved = await db.settings.get('periodStartDay');
    expect(retrieved).toBeDefined();
    expect(JSON.parse(retrieved!.value)).toBe(day);
  });

  it('should save and retrieve theme setting', async () => {
    const theme = 'dark';
    
    await db.settings.put({
      key: 'theme',
      value: JSON.stringify(theme),
      updatedAt: Date.now()
    });
    
    const retrieved = await db.settings.get('theme');
    expect(retrieved).toBeDefined();
    expect(JSON.parse(retrieved!.value)).toBe(theme);
  });

  it('should update existing setting', async () => {
    const firstValue = 'IDR';
    const secondValue = 'USD';
    
    await db.settings.put({
      key: 'currency',
      value: JSON.stringify(firstValue),
      updatedAt: Date.now()
    });
    
    await db.settings.put({
      key: 'currency',
      value: JSON.stringify(secondValue),
      updatedAt: Date.now()
    });
    
    const retrieved = await db.settings.get('currency');
    expect(retrieved).toBeDefined();
    expect(JSON.parse(retrieved!.value)).toBe(secondValue);
  });
});
