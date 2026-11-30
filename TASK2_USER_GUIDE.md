# Task 2: User Guide - Fitur Undo Hapus & Foto Layar Penuh

## 🎯 Fitur Baru

### 1. Undo Hapus Transaksi (3 Detik)

Sekarang Anda bisa membatalkan penghapusan transaksi dalam waktu 3 detik!

#### Cara Menggunakan:

1. **Buka transaksi yang ingin dihapus**
   - Tap transaksi di daftar transaksi
   - Atau buka dari halaman Home

2. **Hapus transaksi**
   - Scroll ke bawah
   - Tap tombol merah "Hapus Transaksi"
   - Konfirmasi penghapusan

3. **Lihat notifikasi snackbar**
   - Muncul di bagian bawah layar (di atas bottom nav)
   - Pesan: "Dihapus. Batalkan"
   - Tombol hijau: "Batalkan"

4. **Batalkan penghapusan (opsional)**
   - **DALAM 3 DETIK**, tap tombol "Batalkan"
   - Transaksi akan dikembalikan
   - Anda akan dibawa kembali ke halaman edit transaksi

5. **Jika tidak dibatalkan**
   - Setelah 3 detik, snackbar hilang otomatis
   - Transaksi tetap terhapus (soft-delete)
   - Transaksi tidak muncul di daftar, statistik, atau kalender

#### ⚠️ Catatan Penting:
- Foto transaksi TIDAK dihapus saat undo masih aktif
- Transaksi yang dihapus tidak akan muncul di:
  - ✅ Daftar transaksi
  - ✅ Home (transaksi terakhir)
  - ✅ Statistik & grafik
  - ✅ Kalender transaksi
  - ✅ Perhitungan saldo pocket
  - ✅ Perhitungan budget

---

### 2. Foto Layar Penuh

Lihat foto transaksi dalam ukuran penuh dengan mudah!

#### Cara Menggunakan:

1. **Buka transaksi yang ada fotonya**
   - Transaksi dengan foto punya indikator 📷
   - Buka halaman edit transaksi

2. **Lihat thumbnail foto**
   - Scroll ke bagian "Foto (opsional)"
   - Lihat preview foto

3. **Buka foto layar penuh**
   - **Tap pada foto thumbnail**
   - Foto akan terbuka dalam mode layar penuh

4. **Menutup foto**
   Ada 3 cara:
   - ✅ Tap tombol **X** di kanan atas
   - ✅ Tekan tombol **ESC** di keyboard
   - ✅ Tap di **luar foto** (area hitam)

#### ✨ Fitur Photo Viewer:
- Background gelap semi-transparan
- Foto ditampilkan di tengah layar
- Ukuran maksimal: 90% lebar/tinggi layar
- Tombol tutup (X) mudah dijangkau (minimum 48px)
- Animasi fade-in halus (200ms)
- Body tidak bisa di-scroll saat viewer terbuka
- Respek setting "Reduce Motion" di perangkat

---

## 🎨 Tampilan UI

### Snackbar Notification
```
┌────────────────────────────────────────┐
│  Dihapus. Batalkan      [Batalkan]     │
└────────────────────────────────────────┘
     ⬆️ Muncul di sini (80px dari bawah)
```

**Styling:**
- Background: Elevated surface (abu-abu terang)
- Border radius: 12px
- Shadow: Soft elevation
- Tombol aksi: Warna primary (hijau)
- Auto-dismiss: 3 detik

---

### Photo Viewer
```
┌──────────────────────────────────────┐
│                                 [X]  │
│                                      │
│          ┌────────────┐              │
│          │            │              │
│          │   FOTO     │              │
│          │            │              │
│          └────────────┘              │
│                                      │
│      (Tap di luar untuk tutup)       │
└──────────────────────────────────────┘
```

**Styling:**
- Background: Hitam 90% opacity
- Foto: Centered, max 90vw × 90vh
- Tombol X: Lingkaran hitam dengan blur effect
- Border radius: 50% (circular button)

---

## 🔧 Technical Details

### Soft-Delete Mechanism
- Transaksi tidak benar-benar dihapus dari database
- Hanya ditandai dengan timestamp `deletedAt`
- Query otomatis filter transaksi dengan `deletedAt != null`
- Foto tetap tersimpan untuk kemungkinan restore

### Database Schema
```typescript
interface Transaction {
  // ... fields lainnya
  deletedAt?: number; // Unix timestamp, undefined = not deleted
}
```

### Filter Query
Semua query transaksi sudah otomatis filter:
```typescript
.filter(tx => !tx.deletedAt)
// atau
.and(tx => tx.deletedAt === undefined)
```

---

## ♿ Aksesibilitas

### Keyboard Navigation
- ✅ Tab: Navigasi antar elemen
- ✅ Enter: Aktifkan tombol
- ✅ ESC: Tutup photo viewer

### Touch Targets
- ✅ Minimum 48px untuk semua tombol
- ✅ Mudah dijangkau dengan ibu jari

### Motion Preferences
- ✅ Respek `prefers-reduced-motion`
- ✅ Animasi minimal untuk pengguna yang sensitif gerakan

### Screen Readers
- ✅ Semantic HTML
- ✅ ARIA labels yang deskriptif
- ✅ Role attributes untuk dialog/modal

---

## 🐛 Troubleshooting

### Snackbar tidak muncul?
- Pastikan Anda mengkonfirmasi penghapusan
- Periksa apakah snackbar tertutup oleh elemen lain
- Coba refresh halaman

### Tombol "Batalkan" tidak berfungsi?
- Pastikan Anda tap dalam 3 detik
- Jangan tap di luar area tombol
- Pastikan koneksi stabil

### Photo Viewer tidak buka?
- Pastikan transaksi memiliki foto
- Pastikan tap langsung di foto thumbnail
- Coba tutup dan buka ulang halaman

### Foto tidak muncul di viewer?
- Pastikan foto sudah selesai di-upload
- Periksa ukuran foto tidak terlalu besar
- Coba hapus dan upload ulang foto

---

## 📱 Browser Support

Fitur ini kompatibel dengan:
- ✅ Chrome/Edge (Desktop & Mobile)
- ✅ Firefox (Desktop & Mobile)
- ✅ Safari (Desktop & Mobile)
- ✅ Progressive Web App (PWA)

---

## 🚀 Tips & Tricks

### Undo Hapus:
1. **Jangan panik!** Anda punya 3 detik untuk membatalkan
2. **Lihat notifikasi** di bagian bawah setelah hapus
3. **Tap cepat** tombol "Batalkan" jika berubah pikiran

### Photo Viewer:
1. **Zoom manual:** Belum tersedia, gunakan browser zoom
2. **Multiple photos:** Satu foto per transaksi (saat ini)
3. **Download foto:** Screenshot dari photo viewer

---

## 🎯 Workflow Example

### Skenario: Hapus transaksi salah, lalu batalkan

```
1. User: Tap transaksi "Makan Siang - Rp 50.000"
2. User: Scroll ke bawah, tap "Hapus Transaksi"
3. App: Show confirm dialog
4. User: Tap "OK"
5. App: Soft-delete transaksi (set deletedAt)
6. App: Show snackbar "Dihapus. Batalkan" (timer: 3s)
7. App: Navigate to /transactions
8. User: "Eh tunggu, salah hapus!"
9. User: Tap "Batalkan" (dalam 3 detik)
10. App: Restore transaksi (deletedAt = null)
11. App: Navigate to /edit-transaction/:id
12. User: "Phew! 😅"
```

### Skenario: Lihat foto transaksi

```
1. User: Tap transaksi dengan icon 📷
2. User: Scroll ke "Foto (opsional)"
3. User: Lihat thumbnail foto struk
4. User: "Mau lihat lebih jelas..."
5. User: Tap foto thumbnail
6. App: Open photo viewer (full screen)
7. User: Lihat detail struk dengan jelas
8. User: Tap X button atau tekan ESC
9. App: Close photo viewer
10. User: "Perfect! 👍"
```

---

**Selamat menggunakan fitur baru! 🎉**

Ada pertanyaan? Hubungi developer atau cek dokumentasi teknis di `TASK2_IMPLEMENTATION_SUMMARY.md`
