import { db } from './schema';

export async function getSetting<T = string>(key: string, defaultValue: T): Promise<T> {
  const setting = await db.settings.get(key);
  if (!setting) return defaultValue;
  
  try {
    return JSON.parse(setting.value) as T;
  } catch {
    return setting.value as T;
  }
}

export async function setSetting(key: string, value: any): Promise<void> {
  await db.settings.put({
    key,
    value: typeof value === 'string' ? value : JSON.stringify(value),
    updatedAt: Date.now()
  });
}
