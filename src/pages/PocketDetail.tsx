import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Pocket, Transaction } from '../db/schema';
import { calculatePocketBalance } from '../utils/balance';
import { formatNumber } from '../utils/calculator';

interface RouteProps {
  path?: string;
  id?: string;
}

type FilterType = 'all' | 'income' | 'expense' | 'transfer';

export function PocketDetail(props: RouteProps) {
  const pocketId = props.id ? parseInt(props.id) : 0;
  const [pocket, setPocket] = useState<Pocket | null>(null);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPocketDetail();
  }, [pocketId]);

  useEffect(() => {
    applyFilter();
  }, [filter, transactions]);

  const loadPocketDetail = async () => {
    setLoading(true);
    
    const pocketData = await db.pockets.get(pocketId);
    if (!pocketData) {
      route('/pockets');
      return;
    }
    
    const bal = await calculatePocketBalance(pocketId);
    
    // Ambil semua transaksi terkait pocket ini
    const txs = await db.transactions
      .filter(tx => 
        !tx.deletedAt &&
        (tx.pocketId === pocketId || 
         tx.fromPocketId === pocketId || 
         tx.toPocketId === pocketId)
      )
      .reverse()
      .sortBy('date');
    
    setPocket(pocketData);
    setBalance(bal);
    setTransactions(txs.reverse());
    setLoading(false);
  };

  const applyFilter = () => {
    let filtered = transactions;
    
    if (filter === 'income') {
      filtered = transactions.filter(tx => tx.type === 'income' && tx.pocketId === pocketId);
    } else if (filter === 'expense') {
      filtered = transactions.filter(tx => tx.type === 'expense' && tx.pocketId === pocketId);
    } else if (filter === 'transfer') {
      filtered = transactions.filter(tx => tx.type === 'transfer');
    }
    
    setFilteredTransactions(filtered);
  };

  const handleEdit = () => {
    route(`/pockets/${pocketId}/edit`);
  };

  const handleArchive = async () => {
    if (!pocket) return;
    
    // Cek apakah ini pocket terakhir yang aktif
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    if (activePockets.length === 1 && !pocket.archivedAt) {
      alert('Tidak bisa mengarsipkan pocket terakhir yang aktif');
      return;
    }
    
    const confirmed = confirm(
      `Yakin mengarsipkan pocket "${pocket.name}"?\n\n` +
      `Pocket yang diarsip tidak akan muncul di daftar pilihan, ` +
      `tapi transaksi lama tetap tersimpan.`
    );
    
    if (confirmed) {
      await db.pockets.update(pocketId, { archivedAt: Date.now() });
      route('/pockets');
    }
  };

  const handleUnarchive = async () => {
    if (!pocket) return;
    
    await db.pockets.update(pocketId, { archivedAt: undefined });
    await loadPocketDetail();
  };

  const handleAddTransaction = () => {
    // Set pocket ini sebagai default di form transaksi
    sessionStorage.setItem('defaultPocketId', pocketId.toString());
    route('/transactions/add');
  };

  const handleTransactionClick = (txId: number) => {
    route(`/transactions/${txId}`);
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <button class="btn-back" onClick={() => route('/pockets')}>‹ Kembali</button>
          <h1>Detail Pocket</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  if (!pocket) {
    return null;
  }

  return (
    <div class="page">
      <div class="page-header">
        <button class="btn-back" onClick={() => route('/pockets')}>‹ Kembali</button>
        <h1>Detail Pocket</h1>
        <div class="header-actions">
          <button class="btn-secondary" onClick={handleEdit}>Edit</button>
          {pocket.archivedAt ? (
            <button class="btn-secondary" onClick={handleUnarchive}>
              Aktifkan
            </button>
          ) : (
            <button class="btn-danger" onClick={handleArchive}>Arsip</button>
          )}
        </div>
      </div>
      
      <div class="page-content">
        {/* Info Pocket */}
        <div class="pocket-detail-card">
          <div class="pocket-detail-header">
            <span class="pocket-emoji-large">{pocket.emoji}</span>
            <div>
              <h2>{pocket.name}</h2>
              {pocket.archivedAt && <span class="badge-archived">Diarsipkan</span>}
              {pocket.description && <p class="text-muted">{pocket.description}</p>}
            </div>
          </div>
          <div class="pocket-detail-balance">
            <div class="balance-label">Saldo Saat Ini</div>
            <div class={`balance-amount ${balance < 0 ? 'negative' : 'positive'}`}>
              Rp {formatNumber(balance)}
            </div>
          </div>
        </div>

        {/* Tombol Tambah Transaksi */}
        <button class="btn-primary btn-block" onClick={handleAddTransaction}>
          + Tambah Transaksi di Pocket Ini
        </button>

        {/* Filter Transaksi */}
        <div class="filter-tabs">
          <button 
            class={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Semua ({transactions.length})
          </button>
          <button 
            class={`filter-tab ${filter === 'income' ? 'active' : ''}`}
            onClick={() => setFilter('income')}
          >
            Masuk
          </button>
          <button 
            class={`filter-tab ${filter === 'expense' ? 'active' : ''}`}
            onClick={() => setFilter('expense')}
          >
            Keluar
          </button>
          <button 
            class={`filter-tab ${filter === 'transfer' ? 'active' : ''}`}
            onClick={() => setFilter('transfer')}
          >
            Transfer
          </button>
        </div>

        {/* Daftar Transaksi */}
        <div class="transaction-list">
          {filteredTransactions.length === 0 ? (
            <div class="empty-state">
              <p>Belum ada transaksi{filter !== 'all' ? ' untuk filter ini' : ''}</p>
            </div>
          ) : (
            filteredTransactions.map(tx => (
              <TransactionItem 
                key={tx.id} 
                transaction={tx} 
                pocketId={pocketId}
                onClick={() => handleTransactionClick(tx.id!)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function TransactionItem({ 
  transaction, 
  pocketId,
  onClick 
}: { 
  transaction: Transaction; 
  pocketId: number;
  onClick: () => void;
}) {
  const [category, setCategory] = useState<string>('');
  const [fromPocket, setFromPocket] = useState<string>('');
  const [toPocket, setToPocket] = useState<string>('');

  useEffect(() => {
    loadDetails();
  }, []);

  const loadDetails = async () => {
    if (transaction.categoryId) {
      const cat = await db.categories.get(transaction.categoryId);
      setCategory(cat ? `${cat.emoji} ${cat.name}` : 'Kategori Dihapus');
    }
    
    if (transaction.type === 'transfer') {
      if (transaction.fromPocketId) {
        const fp = await db.pockets.get(transaction.fromPocketId);
        setFromPocket(fp ? fp.name : 'Pocket Dihapus');
      }
      if (transaction.toPocketId) {
        const tp = await db.pockets.get(transaction.toPocketId);
        setToPocket(tp ? tp.name : 'Pocket Dihapus');
      }
    }
  };

  const getAmountClass = () => {
    if (transaction.type === 'income') return 'positive';
    if (transaction.type === 'expense') return 'negative';
    if (transaction.type === 'transfer') {
      if (transaction.fromPocketId === pocketId) return 'negative';
      if (transaction.toPocketId === pocketId) return 'positive';
    }
    return '';
  };

  const getAmountPrefix = () => {
    if (transaction.type === 'income') return '+';
    if (transaction.type === 'expense') return '-';
    if (transaction.type === 'transfer') {
      if (transaction.fromPocketId === pocketId) return '-';
      if (transaction.toPocketId === pocketId) return '+';
    }
    return '';
  };

  return (
    <div class="transaction-item" onClick={onClick}>
      <div class="transaction-item-left">
        <div class="transaction-category">
          {transaction.type === 'transfer' ? (
            <span>🔁 {fromPocket} → {toPocket}</span>
          ) : (
            <span>{category}</span>
          )}
        </div>
        {transaction.note && (
          <div class="transaction-note">{transaction.note}</div>
        )}
        <div class="transaction-date">{transaction.date}</div>
      </div>
      <div class={`transaction-amount ${getAmountClass()}`}>
        {getAmountPrefix()}Rp {formatNumber(transaction.amount)}
      </div>
    </div>
  );
}
