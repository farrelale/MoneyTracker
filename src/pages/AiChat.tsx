import { useState, useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { db } from '../db/schema';
import { buildAiContext } from '../utils/ai-context';
import { loadAiConfig, askAi } from '../services/ai';
import { getPeriodByType } from '../utils/stats';

interface RouteProps {
  path?: string;
}

interface Message {
  role: 'user' | 'ai';
  text: string;
  timestamp: number;
}

const QUICK_QUESTIONS = [
  'Ringkasan 3 bulan terakhir',
  'Kategori paling boros?',
  'Tips hemat bulan ini',
  'Bandingkan bulan ini vs lalu'
];

export function AiChat(_props: RouteProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasConfig, setHasConfig] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkConfig();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  async function checkConfig() {
    const config = await loadAiConfig();
    setHasConfig(!!config && (
      (config.provider === 'gemini' && !!config.geminiApiKey) ||
      (config.provider === 'custom' && !!config.customBaseUrl && !!config.customApiKey && !!config.customModel)
    ));
  }

  function scrollToBottom() {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  async function handleSend(text: string) {
    if (!text.trim() || loading) return;

    const userMessage: Message = {
      role: 'user',
      text: text.trim(),
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const config = await loadAiConfig();
      if (!config) {
        throw new Error('Konfigurasi AI tidak ditemukan');
      }

      // Build context dengan trend untuk pertanyaan yang lebih kompleks
      const periodSetting = await db.settings.get('periodStartDay');
      const startDay = periodSetting ? parseInt(periodSetting.value) : 25;
      const period = getPeriodByType('month', 0, startDay);
      const now = new Date();
      const periodLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

      const context = await buildAiContext(period, 'month', periodLabel, true);

      const result = await askAi(config, text.trim(), context);

      const aiMessage: Message = {
        role: 'ai',
        text: result.success ? (result.text || 'Tidak ada respons') : (result.error || 'Gagal mendapatkan jawaban'),
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error: any) {
      const errorMessage: Message = {
        role: 'ai',
        text: `Error: ${error.message || 'Terjadi kesalahan'}`,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  }

  function handleQuickQuestion(question: string) {
    handleSend(question);
  }

  if (!hasConfig) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => route('/stats')}>‹</button>
          <h1>Tanya AI</h1>
        </div>
        <div class="page-content">
          <div class="ai-chat-empty">
            <h2>AI belum dikonfigurasi</h2>
            <p>Aktifkan AI terlebih dahulu untuk menggunakan fitur ini</p>
            <button 
              class="btn-primary"
              onClick={() => route('/ai-settings')}
            >
              Atur AI
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class="page ai-chat-page">
      <div class="page-header">
        <button class="btn-back" onClick={() => route('/stats')}>‹</button>
        <h1>Tanya AI</h1>
      </div>

      <div class="ai-chat-container">
        <div class="ai-chat-messages">
          {messages.length === 0 ? (
            <div class="ai-chat-welcome">
              <h2>💬 Tanya tentang keuanganmu</h2>
              <p>Contoh pertanyaan:</p>
              <div class="quick-questions">
                {QUICK_QUESTIONS.map(q => (
                  <button 
                    key={q}
                    class="quick-question-btn"
                    onClick={() => handleQuickQuestion(q)}
                    disabled={loading}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, index) => (
                <div key={index} class={`chat-message ${msg.role}`}>
                  <div class="message-bubble">
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}
            </>
          )}

          {loading && (
            <div class="chat-message ai">
              <div class="message-bubble loading">
                <span class="typing-indicator">
                  <span>.</span><span>.</span><span>.</span>
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div class="ai-chat-input">
          <input 
            type="text"
            value={inputText}
            onChange={(e) => setInputText((e.target as HTMLInputElement).value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !loading) {
                handleSend(inputText);
              }
            }}
            placeholder="Tanya tentang keuanganmu..."
            disabled={loading}
          />
          <button 
            class="btn-send"
            onClick={() => handleSend(inputText)}
            disabled={loading || !inputText.trim()}
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}
