/**
 * Ubah Date menjadi 'YYYY-MM-DD' memakai tanggal LOKAL (zona waktu HP).
 *
 * Jangan pakai `date.toISOString().split('T')[0]`: itu memakai UTC,
 * sehingga di WIB (UTC+7) tengah malam tanggal 25 menjadi tanggal 24.
 */
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
