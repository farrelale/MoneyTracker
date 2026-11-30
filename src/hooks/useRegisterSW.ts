import { useState, useEffect } from 'preact/hooks';

/** Cek versi baru tiap 30 menit selama app terbuka. */
const UPDATE_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Pantau service worker baru dan tampilkan banner "Versi baru tersedia".
 *
 * Perbaikan dari versi lama:
 * - Versi baru yang SUDAH menunggu (waiting) sebelum app terbuka langsung
 *   memunculkan banner. Dulu banner tidak muncul karena event `updatefound`
 *   sudah lewat sebelum listener dipasang.
 * - Cek versi baru saat app dibuka lagi dari background dan tiap 30 menit.
 *   App yang dipasang di layar utama jarang memeriksa sendiri.
 * - Muat ulang setelah service worker baru benar-benar aktif
 *   (`controllerchange`), bukan langsung, agar tidak memuat file lama.
 */
export function useRegisterSW() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let intervalId: number | undefined;
    let cancelled = false;

    const watchInstalling = (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          setNeedRefresh(true);
        }
      });
    };

    const checkForUpdate = (reg: ServiceWorkerRegistration) => {
      reg.update().catch(() => {
        /* offline atau gagal jaringan: abaikan, coba lagi nanti */
      });
    };

    const onVisible = (reg: ServiceWorkerRegistration) => () => {
      if (document.visibilityState === 'visible') checkForUpdate(reg);
    };
    let visibleHandler: (() => void) | undefined;

    navigator.serviceWorker.ready.then((reg) => {
      if (cancelled) return;
      setRegistration(reg);

      // Versi baru sudah menunggu sebelum app dibuka
      if (reg.waiting && navigator.serviceWorker.controller) {
        setNeedRefresh(true);
      }
      // Versi baru sedang dipasang saat ini
      watchInstalling(reg.installing);
      reg.addEventListener('updatefound', () => watchInstalling(reg.installing));

      checkForUpdate(reg);
      visibleHandler = onVisible(reg);
      document.addEventListener('visibilitychange', visibleHandler);
      intervalId = window.setInterval(() => checkForUpdate(reg), UPDATE_INTERVAL_MS);
    });

    return () => {
      cancelled = true;
      if (intervalId) window.clearInterval(intervalId);
      if (visibleHandler) document.removeEventListener('visibilitychange', visibleHandler);
    };
  }, []);

  const updateServiceWorker = async (reloadPage = false) => {
    setNeedRefresh(false);
    const waiting = registration?.waiting;
    if (!waiting) {
      if (reloadPage) window.location.reload();
      return;
    }
    if (reloadPage) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      // Cadangan bila controllerchange tidak terpicu
      window.setTimeout(() => {
        if (!reloaded) {
          reloaded = true;
          window.location.reload();
        }
      }, 3000);
    }
    waiting.postMessage({ type: 'SKIP_WAITING' });
  };

  return {
    needRefresh,
    updateServiceWorker
  };
}
