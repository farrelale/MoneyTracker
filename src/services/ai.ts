import { db } from '../db/schema';
import type { AiContext } from '../utils/ai-context';

export type AiProvider = 'gemini' | 'custom';

export interface AiConfig {
  provider: AiProvider;
  geminiApiKey?: string;
  geminiModel?: string;
  customBaseUrl?: string;
  customApiKey?: string;
  customModel?: string;
}

export interface AiResponse {
  success: boolean;
  text?: string;
  error?: string;
  errorType?: 'auth' | 'quota' | 'network' | 'timeout' | 'validation' | 'busy' | 'model' | 'unknown';
}

export interface GeminiModel {
  name: string;
  displayName: string;
  supportedGenerationMethods: string[];
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT = 30000; // 30 detik
const RETRY_DELAYS = [1000, 2500]; // jeda coba ulang saat server sibuk (5xx)

/**
 * Model khusus (suara, gambar, video, embedding, live) tidak bisa dipakai
 * untuk ringkasan teks atau chat. Contoh: "*-flash-lite-tts" menolak chat.
 */
const NON_TEXT_MODEL_PATTERN = /(tts|audio|image|imagen|veo|embed|live|aqa|robotics|computer-use|lyria)/i;

export function isTextChatModel(name: string): boolean {
  return !NON_TEXT_MODEL_PATTERN.test(name);
}

/**
 * Body request Gemini: SATU giliran user. Instruksi sistem digabung ke teks,
 * karena sebagian model menolak percakapan banyak giliran
 * ("Multiturn chat is not enabled for this model").
 */
export function buildGeminiRequestBody(prompt: string, context: any, systemPrompt?: string) {
  let text = prompt;
  if (context && Object.keys(context).length > 0) {
    text += '\n\nData:\n' + JSON.stringify(context, null, 2);
  }
  if (systemPrompt) {
    text = systemPrompt + '\n\n---\n\n' + text;
  }
  return {
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: { maxOutputTokens: 500, temperature: 0.7 }
  };
}

/** Ubah status HTTP gagal jadi pesan Indonesia yang jelas. */
export function mapAiHttpError(status: number, errorText: string): AiResponse {
  if (status === 401 || status === 403) {
    return { success: false, error: 'Kunci API tidak valid atau tidak punya izin', errorType: 'auth' };
  }
  if (status === 429) {
    return { success: false, error: 'Kuota API habis. Coba lagi nanti', errorType: 'quota' };
  }
  if (status === 404) {
    return { success: false, error: 'Model tidak ditemukan atau tidak bisa dipakai. Pilih model lain di Pengaturan > AI', errorType: 'model' };
  }
  if (status === 400 && /multiturn|not supported|not enabled|modalit/i.test(errorText)) {
    return { success: false, error: 'Model ini tidak bisa dipakai untuk ringkasan teks. Pilih model lain di Pengaturan > AI', errorType: 'model' };
  }
  if (status >= 500) {
    return { success: false, error: 'Server AI sedang sibuk. Coba lagi sebentar lagi, atau pilih model lain', errorType: 'busy' };
  }
  return { success: false, error: `Error ${status}: ${errorText.slice(0, 300)}`, errorType: 'unknown' };
}

/** fetch yang mencoba ulang (maks 2x) bila server sibuk (500/502/503/504). */
export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  delays: number[] = RETRY_DELAYS
): Promise<Response> {
  let response = await fetch(url, init);
  for (const delay of delays) {
    if (![500, 502, 503, 504].includes(response.status)) break;
    await new Promise(r => setTimeout(r, delay));
    response = await fetch(url, init);
  }
  return response;
}

/**
 * Load AI configuration dari database
 */
export async function loadAiConfig(): Promise<AiConfig | null> {
  const provider = await db.settings.get('aiProvider');
  const geminiApiKey = await db.settings.get('aiGeminiApiKey');
  const geminiModel = await db.settings.get('aiGeminiModel');
  const customBaseUrl = await db.settings.get('aiCustomBaseUrl');
  const customApiKey = await db.settings.get('aiCustomApiKey');
  const customModel = await db.settings.get('aiCustomModel');

  if (!provider) return null;

  return {
    provider: provider.value as AiProvider,
    geminiApiKey: geminiApiKey?.value,
    geminiModel: geminiModel?.value,
    customBaseUrl: customBaseUrl?.value,
    customApiKey: customApiKey?.value,
    customModel: customModel?.value
  };
}

/**
 * Save AI configuration ke database
 */
export async function saveAiConfig(config: AiConfig): Promise<void> {
  const now = Date.now();

  await db.settings.put({ key: 'aiProvider', value: config.provider, updatedAt: now });

  if (config.geminiApiKey !== undefined) {
    await db.settings.put({ key: 'aiGeminiApiKey', value: config.geminiApiKey, updatedAt: now });
  }
  if (config.geminiModel !== undefined) {
    await db.settings.put({ key: 'aiGeminiModel', value: config.geminiModel, updatedAt: now });
  }
  if (config.customBaseUrl !== undefined) {
    await db.settings.put({ key: 'aiCustomBaseUrl', value: config.customBaseUrl, updatedAt: now });
  }
  if (config.customApiKey !== undefined) {
    await db.settings.put({ key: 'aiCustomApiKey', value: config.customApiKey, updatedAt: now });
  }
  if (config.customModel !== undefined) {
    await db.settings.put({ key: 'aiCustomModel', value: config.customModel, updatedAt: now });
  }
}

/**
 * Delete AI API keys dari database
 */
export async function deleteAiKeys(): Promise<void> {
  await db.settings.delete('aiGeminiApiKey');
  await db.settings.delete('aiCustomApiKey');
}

/**
 * Fetch daftar model Gemini yang tersedia
 */
export async function fetchGeminiModels(apiKey: string): Promise<GeminiModel[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${GEMINI_API_BASE}/models`, {
      headers: {
        'x-goog-api-key': apiKey
      },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    
    // Filter hanya model yang mendukung generateContent
    const models = data.models || [];
    return models
      .filter((m: any) => 
        m.supportedGenerationMethods && 
        m.supportedGenerationMethods.includes('generateContent') &&
        isTextChatModel(m.name)
      )
      .map((m: any) => ({
        name: m.name.replace('models/', ''),
        displayName: m.displayName,
        supportedGenerationMethods: m.supportedGenerationMethods
      }));
  } catch (error: any) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      throw new Error('timeout');
    }
    throw error;
  }
}

/**
 * Pilih model Gemini default
 * Prioritas: flash-lite terbaru > flash terbaru
 */
export function selectDefaultGeminiModel(models: GeminiModel[]): string | null {
  if (models.length === 0) return null;

  // Cari flash-lite terbaru
  const flashLiteModels = models.filter(m => 
    m.name.includes('flash') && m.name.includes('lite')
  );
  if (flashLiteModels.length > 0) {
    return flashLiteModels[flashLiteModels.length - 1].name;
  }

  // Cari flash terbaru (bukan lite)
  const flashModels = models.filter(m => 
    m.name.includes('flash') && !m.name.includes('lite')
  );
  if (flashModels.length > 0) {
    return flashModels[flashModels.length - 1].name;
  }

  // Fallback: model pertama
  return models[0].name;
}

/**
 * Test koneksi AI
 */
export async function testAiConnection(config: AiConfig): Promise<AiResponse> {
  if (config.provider === 'gemini') {
    if (!config.geminiApiKey) {
      return {
        success: false,
        error: 'Kunci API Gemini tidak diisi',
        errorType: 'validation'
      };
    }

    return await callGemini(
      config.geminiApiKey,
      config.geminiModel || 'gemini-1.5-flash',
      'Halo! Balas dengan "OK" jika kamu bisa menerima pesan ini.',
      {}
    );
  } else {
    if (!config.customBaseUrl || !config.customApiKey || !config.customModel) {
      return {
        success: false,
        error: 'Base URL, kunci API, atau nama model tidak lengkap',
        errorType: 'validation'
      };
    }

    return await callCustomOpenAI(
      config.customBaseUrl,
      config.customApiKey,
      config.customModel,
      'Halo! Balas dengan "OK" jika kamu bisa menerima pesan ini.',
      {}
    );
  }
}

/**
 * Generate ringkasan AI untuk periode
 */
export async function generateAiSummary(
  config: AiConfig,
  context: AiContext
): Promise<AiResponse> {
  const systemPrompt = buildSystemPrompt(context.currency);
  const userPrompt = buildSummaryPrompt(context);

  if (config.provider === 'gemini') {
    if (!config.geminiApiKey) {
      return {
        success: false,
        error: 'Kunci API Gemini tidak dikonfigurasi',
        errorType: 'validation'
      };
    }

    return await callGemini(
      config.geminiApiKey,
      config.geminiModel || 'gemini-1.5-flash',
      userPrompt,
      context,
      systemPrompt
    );
  } else {
    if (!config.customBaseUrl || !config.customApiKey || !config.customModel) {
      return {
        success: false,
        error: 'Konfigurasi Custom AI tidak lengkap',
        errorType: 'validation'
      };
    }

    return await callCustomOpenAI(
      config.customBaseUrl,
      config.customApiKey,
      config.customModel,
      userPrompt,
      context,
      systemPrompt
    );
  }
}

/**
 * Tanya AI dengan pertanyaan custom
 */
export async function askAi(
  config: AiConfig,
  question: string,
  context: AiContext
): Promise<AiResponse> {
  const systemPrompt = buildSystemPrompt(context.currency);

  if (config.provider === 'gemini') {
    if (!config.geminiApiKey) {
      return {
        success: false,
        error: 'Kunci API Gemini tidak dikonfigurasi',
        errorType: 'validation'
      };
    }

    return await callGemini(
      config.geminiApiKey,
      config.geminiModel || 'gemini-1.5-flash',
      question,
      context,
      systemPrompt
    );
  } else {
    if (!config.customBaseUrl || !config.customApiKey || !config.customModel) {
      return {
        success: false,
        error: 'Konfigurasi Custom AI tidak lengkap',
        errorType: 'validation'
      };
    }

    return await callCustomOpenAI(
      config.customBaseUrl,
      config.customApiKey,
      config.customModel,
      question,
      context,
      systemPrompt
    );
  }
}

/**
 * Build system prompt untuk AI
 */
function buildSystemPrompt(currency: 'IDR' | 'USD'): string {
  const currencyFormat = currency === 'IDR' ? 'Rp25.000' : '$25.00';
  
  return `Kamu adalah asisten keuangan pribadi yang ramah dan membantu. 
Tugasmu: analisis data keuangan user dan berikan insight singkat, jelas, dan ramah.

Aturan:
- Gunakan bahasa Indonesia yang santai tapi sopan
- Format uang: ${currencyFormat}
- Jawab singkat (maks 3-4 kalimat untuk ringkasan, maks 5-6 untuk pertanyaan)
- Jangan mengarang angka di luar data yang diberikan
- Jika data kurang untuk menjawab, akui dengan jujur
- Berikan insight yang actionable dan positif
- Jangan gunakan emoji berlebihan`;
}

/**
 * Build prompt untuk ringkasan periode
 */
function buildSummaryPrompt(context: AiContext): string {
  const { summary, categoryBreakdown, periodLabel } = context;
  
  let prompt = `Buatkan ringkasan singkat keuangan untuk periode ${periodLabel}:\n\n`;
  prompt += `Total Pemasukan: ${summary.totalIncome}\n`;
  prompt += `Total Pengeluaran: ${summary.totalExpense}\n`;
  prompt += `Selisih: ${summary.netBalance}\n`;
  prompt += `Jumlah Transaksi: ${summary.transactionCount}\n\n`;
  
  if (categoryBreakdown.length > 0) {
    prompt += 'Pengeluaran per Kategori:\n';
    categoryBreakdown.forEach(cat => {
      prompt += `- ${cat.emoji} ${cat.categoryName}: ${cat.amount} (${cat.percentage.toFixed(1)}%)\n`;
    });
  }
  
  prompt += '\nBuatkan:\n';
  prompt += '1. Ringkasan singkat (1-2 kalimat) tentang kondisi keuangan periode ini\n';
  prompt += '2. Satu quote ramah dan relevan berdasarkan pola pengeluaran (contoh: "Periode ini banyak spending di Hiburan, lagi happy ya!")';
  
  return prompt;
}

/**
 * Call Gemini API
 */
async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  context: any,
  systemPrompt?: string
): Promise<AiResponse> {
  if (!isTextChatModel(model)) {
    return {
      success: false,
      error: 'Model ini khusus suara/gambar, bukan teks. Pilih model lain di Pengaturan > AI',
      errorType: 'model'
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetchWithRetry(
      `${GEMINI_API_BASE}/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(buildGeminiRequestBody(prompt, context, systemPrompt)),
        signal: controller.signal
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      return mapAiHttpError(response.status, errorText);

    }

    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) {
      return {
        success: false,
        error: 'Tidak ada respons dari AI',
        errorType: 'unknown'
      };
    }

    const text = data.candidates[0].content.parts[0].text;

    return {
      success: true,
      text
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      return {
        success: false,
        error: 'Permintaan timeout (lebih dari 30 detik)',
        errorType: 'timeout'
      };
    }

    return {
      success: false,
      error: `Gagal menghubungi server: ${error.message}`,
      errorType: 'network'
    };
  }
}

/**
 * Call Custom OpenAI-compatible API
 */
async function callCustomOpenAI(
  baseUrl: string,
  apiKey: string,
  model: string,
  prompt: string,
  context: any,
  systemPrompt?: string
): Promise<AiResponse> {
  // Validasi URL harus https
  if (!baseUrl.startsWith('https://')) {
    return {
      success: false,
      error: 'Base URL harus menggunakan HTTPS',
      errorType: 'validation'
    };
  }

  // Pastikan baseUrl tidak diakhiri dengan /
  const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const messages: any[] = [];

    if (systemPrompt) {
      messages.push({
        role: 'system',
        content: systemPrompt
      });
    }

    // Gabungkan context dengan prompt
    let fullPrompt = prompt;
    if (Object.keys(context).length > 0) {
      fullPrompt += '\n\nData:\n' + JSON.stringify(context, null, 2);
    }

    messages.push({
      role: 'user',
      content: fullPrompt
    });

    const response = await fetchWithRetry(`${cleanBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 500,
        temperature: 0.7
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      return mapAiHttpError(response.status, errorText);

    }

    const data = await response.json();
    
    if (!data.choices || data.choices.length === 0) {
      return {
        success: false,
        error: 'Tidak ada respons dari AI',
        errorType: 'unknown'
      };
    }

    const text = data.choices[0].message.content;

    return {
      success: true,
      text
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      return {
        success: false,
        error: 'Permintaan timeout (lebih dari 30 detik)',
        errorType: 'timeout'
      };
    }

    // Check for CORS error
    if (error.message.includes('CORS') || error.message.includes('Failed to fetch')) {
      return {
        success: false,
        error: 'Gagal menghubungi server. Periksa URL atau koneksi internet',
        errorType: 'network'
      };
    }

    return {
      success: false,
      error: `Gagal menghubungi server: ${error.message}`,
      errorType: 'network'
    };
  }
}
