import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  isTextChatModel,
  buildGeminiRequestBody,
  mapAiHttpError,
  fetchWithRetry
} from './ai';

describe('isTextChatModel', () => {
  it('menolak model suara, gambar, embedding, live', () => {
    expect(isTextChatModel('gemini-3.8-flash-lite-tts')).toBe(false);
    expect(isTextChatModel('gemini-2.5-flash-preview-tts')).toBe(false);
    expect(isTextChatModel('gemini-2.5-flash-image')).toBe(false);
    expect(isTextChatModel('imagen-4.0-generate')).toBe(false);
    expect(isTextChatModel('text-embedding-004')).toBe(false);
    expect(isTextChatModel('gemini-live-2.5-flash')).toBe(false);
    expect(isTextChatModel('gemini-2.5-flash-native-audio')).toBe(false);
  });

  it('menerima model teks biasa', () => {
    expect(isTextChatModel('gemini-3.1-flash-lite')).toBe(true);
    expect(isTextChatModel('gemini-3.8-flash')).toBe(true);
    expect(isTextChatModel('gemma-4-27b-it')).toBe(true);
  });
});

describe('buildGeminiRequestBody', () => {
  it('hanya satu giliran user (tanpa multiturn)', () => {
    const body = buildGeminiRequestBody('Ringkas', { total: 1000 }, 'Kamu asisten MoniKu');
    expect(body.contents).toHaveLength(1);
    expect(body.contents[0].role).toBe('user');
  });

  it('instruksi sistem dan data ikut di teks yang sama', () => {
    const body = buildGeminiRequestBody('Ringkas', { total: 1000 }, 'Kamu asisten MoniKu');
    const text = body.contents[0].parts[0].text;
    expect(text.startsWith('Kamu asisten MoniKu')).toBe(true);
    expect(text).toContain('Ringkas');
    expect(text).toContain('"total": 1000');
  });

  it('tanpa instruksi sistem dan data kosong tetap satu giliran', () => {
    const body = buildGeminiRequestBody('Halo', {});
    expect(body.contents).toHaveLength(1);
    expect(body.contents[0].parts[0].text).toBe('Halo');
  });
});

describe('mapAiHttpError', () => {
  it('503 dan 5xx lain = server sibuk', () => {
    expect(mapAiHttpError(503, 'high demand').errorType).toBe('busy');
    expect(mapAiHttpError(500, '').errorType).toBe('busy');
  });

  it('404 = model tidak bisa dipakai', () => {
    expect(mapAiHttpError(404, 'not found').errorType).toBe('model');
  });

  it('400 multiturn = model tidak cocok', () => {
    const r = mapAiHttpError(400, '{"message":"Multiturn chat is not enabled for this model"}');
    expect(r.errorType).toBe('model');
    expect(r.error).toContain('Pilih model lain');
  });

  it('401/403 = kunci, 429 = kuota', () => {
    expect(mapAiHttpError(401, '').errorType).toBe('auth');
    expect(mapAiHttpError(403, '').errorType).toBe('auth');
    expect(mapAiHttpError(429, '').errorType).toBe('quota');
  });

  it('400 lain tetap unknown dengan teks dipotong', () => {
    const r = mapAiHttpError(400, 'x'.repeat(1000));
    expect(r.errorType).toBe('unknown');
    expect(r.error!.length).toBeLessThan(400);
  });
});

describe('fetchWithRetry', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mencoba ulang saat 503 lalu berhasil', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await fetchWithRetry('https://x.test', {}, [0, 0]);
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('berhenti setelah 2 kali coba ulang', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response('busy', { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await fetchWithRetry('https://x.test', {}, [0, 0]);
    expect(res.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('tidak mencoba ulang untuk 400/401/429', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response('bad', { status: 429 }));
    vi.stubGlobal('fetch', fetchMock);
    await fetchWithRetry('https://x.test', {}, [0, 0]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
