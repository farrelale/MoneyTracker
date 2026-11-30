import { useState, useEffect } from 'preact/hooks';
import Router from 'preact-router';
import { createHashHistory } from 'history';
import { Home } from './pages/Home';
import { Transactions } from './pages/Transactions';
import { AddTransaction } from './pages/AddTransaction';
import { EditTransaction } from './pages/EditTransaction';
import { Stats } from './pages/Stats';
import { Pockets } from './pages/Pockets';
import { PocketDetail } from './pages/PocketDetail';
import { PocketForm } from './pages/PocketForm';
import { Categories } from './pages/Categories';
import { CategoryForm } from './pages/CategoryForm';
import { Budget } from './pages/Budget';
import { BudgetForm } from './pages/BudgetForm';
import { More } from './pages/More';
import { Settings } from './pages/Settings';
import { AppSettings } from './pages/AppSettings';
import { AiSettings } from './pages/AiSettings';
import { AiChat } from './pages/AiChat';
import { PINSetup } from './pages/PINSetup';
import { PINManage } from './pages/PINManage';
import { Export } from './pages/Export';
import { Backup } from './pages/Backup';
import { BottomNav } from './components/BottomNav';
import { FloatingAddButton } from './components/FloatingAddButton';
import { LockScreen } from './components/LockScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import PWAUpdateBanner from './components/PWAUpdateBanner';
import OfflineIndicator from './components/OfflineIndicator';
import InstallPrompt from './components/InstallPrompt';
import { db } from './db/schema';
import { requestPersistentStorage } from './utils/storage-persist';

const BACKGROUND_TIMEOUT = 60000; // 1 menit
const hashHistory = createHashHistory();

export function App() {
  const [currentPath, setCurrentPath] = useState('/');
  const [isLocked, setIsLocked] = useState(false);
  const [hasPIN, setHasPIN] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [lastActiveTime, setLastActiveTime] = useState(Date.now());
  
  useEffect(() => {
    checkPINStatus();
    requestPersistentStorage();
  }, []);
  
  useEffect(() => {
    if (!hasPIN) return;
    
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // App masuk background
        setLastActiveTime(Date.now());
      } else {
        // App kembali ke foreground
        const now = Date.now();
        const timeInBackground = now - lastActiveTime;
        
        if (timeInBackground > BACKGROUND_TIMEOUT) {
          setIsLocked(true);
        }
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [hasPIN, lastActiveTime]);
  
  async function checkPINStatus() {
    const pinHashSetting = await db.settings.get('pinHash');
    const hasPINEnabled = !!pinHashSetting;
    
    setHasPIN(hasPINEnabled);
    setIsLocked(hasPINEnabled); // Lock screen on app start if PIN is enabled
    setIsInitialized(true);
  }
  
  const handleUnlock = () => {
    setIsLocked(false);
    setLastActiveTime(Date.now());
  };
  
  const handleRoute = (e: any) => {
    setCurrentPath(e.url);
  };
  
  if (!isInitialized) {
    return <div class="app">Loading...</div>;
  }
  
  if (isLocked) {
    return (
      <div class="app">
        <LockScreen onUnlock={handleUnlock} />
      </div>
    );
  }
  
  return (
    <ErrorBoundary>
      <div class="app">
        <PWAUpdateBanner />
        <OfflineIndicator />
        <InstallPrompt />
        <main class="main-content">
          <Router onChange={handleRoute} history={hashHistory}>
            <Home path="/" />
            <Transactions path="/transactions" />
            <AddTransaction path="/transactions/add" />
            <EditTransaction path="/transactions/edit/:id" />
            <Stats path="/stats" />
            <Pockets path="/pockets" />
            <PocketDetail path="/pockets/:id" />
            <PocketForm path="/pockets/new" />
            <PocketForm path="/pockets/:id/edit" />
            <Categories path="/categories" />
            <CategoryForm path="/categories/new" />
            <CategoryForm path="/categories/:id/edit" />
            <Budget path="/budget" />
            <BudgetForm path="/budget/new" />
            <BudgetForm path="/budget/:id/edit" />
            <More path="/more" />
            <Settings path="/settings" />
            <AppSettings path="/app-settings" />
            <AiSettings path="/ai-settings" />
            <AiChat path="/ai-chat" />
            <PINSetup path="/pin-setup" />
            <PINManage path="/pin-manage" />
            <Export path="/export" />
            <Backup path="/backup" />
          </Router>
        </main>
        <FloatingAddButton currentPath={currentPath} />
        <BottomNav currentPath={currentPath} />
      </div>
    </ErrorBoundary>
  );
}
