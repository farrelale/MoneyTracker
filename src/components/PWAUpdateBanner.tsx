import { useRegisterSW } from '../hooks/useRegisterSW';

export default function PWAUpdateBanner() {
  const {
    needRefresh,
    updateServiceWorker
  } = useRegisterSW();
  
  if (!needRefresh) return null;
  
  return (
    <div class="pwa-update-banner">
      <div class="pwa-update-content">
        <p>Versi baru tersedia</p>
        <button 
          class="btn-update" 
          onClick={() => updateServiceWorker(true)}
        >
          Muat Ulang
        </button>
        <button 
          class="btn-dismiss" 
          onClick={() => updateServiceWorker(false)}
        >
          Nanti
        </button>
      </div>
    </div>
  );
}
