import { useState } from 'preact/hooks';
import { TransactionList } from '../components/TransactionList';
import { TransactionCalendar } from '../components/TransactionCalendar';
import { IconList, IconCalendar } from '../components/Icons';

interface RouteProps {
  path?: string;
}

type TabView = 'list' | 'calendar';

export function Transactions(_props: RouteProps) {
  const [activeTab, setActiveTab] = useState<TabView>('list');
  
  return (
    <div class="page">
      <div class="page-header">
        <h1>Transaksi</h1>
        <p>Daftar semua transaksi</p>
      </div>
      
      {/* Tab Toggle */}
      <div class="tabs-container">
        <button 
          class={`tab-btn ${activeTab === 'list' ? 'active' : ''}`}
          onClick={() => setActiveTab('list')}
          type="button"
        >
          <IconList size={20} />
          <span>Daftar</span>
        </button>
        <button 
          class={`tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
          type="button"
        >
          <IconCalendar size={20} />
          <span>Kalender</span>
        </button>
      </div>
      
      <div class="page-content">
        {activeTab === 'list' ? <TransactionList /> : <TransactionCalendar />}
      </div>
    </div>
  );
}
