import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';

describe('Onboarding Logic', () => {
  beforeEach(async () => {
    await db.settings.clear();
    await db.pockets.clear();
    await db.transactions.clear();
  });

  it('should determine if onboarding is needed for new user', async () => {
    // New user: no onboardingDone flag, no pockets, no transactions
    const onboardingDone = await db.settings.get('onboardingDone');
    const pockets = await db.pockets.toArray();
    const transactions = await db.transactions.toArray();
    
    expect(onboardingDone).toBeUndefined();
    expect(pockets.length).toBe(0);
    expect(transactions.length).toBe(0);
  });

  it('should skip onboarding for existing user with data', async () => {
    // Simulate existing user
    await db.pockets.add({
      name: 'My Wallet',
      purpose: 'daily',
      description: 'Main pocket',
      emoji: '💰',
      initialBalance: 100000,
      createdAt: Date.now()
    });
    
    const pockets = await db.pockets.toArray();
    expect(pockets.length).toBe(1);
  });

  it('should save onboarding settings correctly', async () => {
    // Simulate onboarding completion
    await db.settings.put({
      key: 'currency',
      value: 'IDR',
      updatedAt: Date.now()
    });
    
    await db.settings.put({
      key: 'periodStartDay',
      value: '25',
      updatedAt: Date.now()
    });
    
    await db.settings.put({
      key: 'onboardingDone',
      value: 'true',
      updatedAt: Date.now()
    });
    
    const currency = await db.settings.get('currency');
    const periodStartDay = await db.settings.get('periodStartDay');
    const onboardingDone = await db.settings.get('onboardingDone');
    
    expect(currency?.value).toBe('IDR');
    expect(periodStartDay?.value).toBe('25');
    expect(onboardingDone?.value).toBe('true');
  });

  it('should create first pocket during onboarding', async () => {
    // Simulate pocket creation
    const pocketId = await db.pockets.add({
      name: 'Main Wallet',
      purpose: 'daily',
      description: 'Pocket pertama',
      emoji: '💰',
      initialBalance: 500000,
      createdAt: Date.now()
    });
    
    const pocket = await db.pockets.get(pocketId);
    
    expect(pocket).toBeDefined();
    expect(pocket?.name).toBe('Main Wallet');
    expect(pocket?.initialBalance).toBe(500000);
  });

  it('should handle existing Cash pocket during onboarding', async () => {
    // Create default Cash pocket
    const cashId = await db.pockets.add({
      name: 'Cash',
      purpose: 'daily',
      description: 'Default',
      emoji: '💰',
      initialBalance: 0,
      createdAt: Date.now()
    });
    
    // Check if Cash pocket has transactions
    const txCount = await db.transactions
      .filter(tx => tx.pocketId === cashId && !tx.deletedAt)
      .count();
    
    expect(txCount).toBe(0);
    
    // If no transactions, onboarding can rename this pocket
    if (txCount === 0) {
      await db.pockets.update(cashId, {
        name: 'My Wallet',
        initialBalance: 100000
      });
      
      const updated = await db.pockets.get(cashId);
      expect(updated?.name).toBe('My Wallet');
      expect(updated?.initialBalance).toBe(100000);
    }
  });

  it('should save optional PIN during onboarding', async () => {
    const pin = '123456';
    
    await db.settings.put({
      key: 'pin',
      value: pin,
      updatedAt: Date.now()
    });
    
    const saved = await db.settings.get('pin');
    expect(saved?.value).toBe(pin);
    expect(saved?.value.length).toBe(6);
  });

  it('should allow skipping PIN during onboarding', async () => {
    // Complete onboarding without PIN
    await db.settings.put({
      key: 'onboardingDone',
      value: 'true',
      updatedAt: Date.now()
    });
    
    const pin = await db.settings.get('pin');
    expect(pin).toBeUndefined();
  });
});
