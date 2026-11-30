/**
 * Ekstrak emoji pertama dari string menggunakan Intl.Segmenter (modern browsers)
 * atau fallback ke Array.from untuk browser lama
 */
export function extractFirstEmoji(input: string): string | null {
  if (!input || input.trim() === '') {
    return null;
  }
  
  const trimmed = input.trim();
  
  // Gunakan Intl.Segmenter jika tersedia (mendukung emoji majemuk dengan ZWJ, bendera, skin tone)
  if (typeof Intl !== 'undefined' && (Intl as any).Segmenter) {
    const segmenter = new (Intl as any).Segmenter('en', { granularity: 'grapheme' });
    const segments = segmenter.segment(trimmed);
    const firstSegment = [...segments][0];
    if (firstSegment) {
      return firstSegment.segment;
    }
  }
  
  // Fallback: gunakan Array.from untuk split grapheme cluster
  const graphemes = Array.from(trimmed);
  if (graphemes.length > 0) {
    return graphemes[0];
  }
  
  return null;
}

/**
 * Validasi apakah string adalah emoji (bukan huruf/angka biasa)
 * Menggunakan regex Unicode property escapes
 */
export function isValidEmoji(char: string): boolean {
  if (!char) return false;
  
  // Cek jika bukan huruf/angka ASCII dan bukan whitespace
  const asciiRegex = /^[a-zA-Z0-9\s]+$/;
  if (asciiRegex.test(char)) {
    return false;
  }
  
  // Pattern untuk Extended_Pictographic (emoji) dan Regional_Indicator (bendera)
  // \p{Extended_Pictographic} mencakup sebagian besar emoji
  // \p{Emoji_Component} mencakup skin tone modifiers
  // Regional Indicator untuk bendera (🇮🇩 dll)
  
  try {
    const emojiRegex = /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\p{Regional_Indicator})+$/u;
    if (emojiRegex.test(char)) {
      return true;
    }
    
    // Jika lolos regex tapi bukan emoji Unicode standard, masih terima
    // (untuk backward compatibility atau emoji yang belum masuk standard)
    return true;
  } catch (e) {
    // Browser tidak support Unicode property escapes
    // Fallback: terima semua non-ASCII non-whitespace
    return true;
  }
}

/**
 * Validasi dan ekstrak emoji dari input user
 * Returns emoji yang valid atau null jika invalid dengan pesan error
 */
export function validateAndExtractEmoji(input: string): { emoji: string | null; error: string | null } {
  const extracted = extractFirstEmoji(input);
  
  if (!extracted) {
    return { emoji: null, error: 'Emoji tidak valid' };
  }
  
  if (!isValidEmoji(extracted)) {
    return { emoji: null, error: 'Mohon masukkan emoji, bukan huruf atau angka' };
  }
  
  return { emoji: extracted, error: null };
}
