import { useState, useEffect } from 'preact/hooks';
import { route } from 'preact-router';
import { db, Pocket } from '../db/schema';
import { calculatePocketBalance } from '../utils/balance';
import { formatNumber } from '../utils/calculator';

interface RouteProps {
  path?: string;
}

interface PocketWithBalance extends Pocket {
  balance: number;
}

interface PocketGroup {
  purpose: string;
  purposeLabel: string;
  pockets: PocketWithBalance[];
  total: number;
}

export function Pockets(_props: RouteProps) {
  const [groups, setGroups] = useState<PocketGroup[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [totalAsset, setTotalAsset] = useState(0);
  const [totalDebt, setTotalDebt] = useState(0);
  const [totalBalance, setTotalBalance] = useState(0);

  useEffect(() => {
    loadPockets();
  }, [showArchived]);

  const loadPockets = async () => {
    setLoading(true);
    
    // Ambil pocket sesuai filter arsip
    const query = showArchived 
      ? db.pockets.toArray()
      : db.pockets.filter(p => !p.archivedAt).toArray();
    
    const allPockets = await query;
    
    // Hitung saldo setiap pocket
    const pocketsWithBalance: PocketWithBalance[] = [];
    let asset = 0;
    let debt = 0;
    
    for (const pocket of allPockets) {
      const balance = await calculatePocketBalance(pocket.id!);
      pocketsWithBalance.push({ ...pocket, balance });
      
      if (!pocket.archivedAt) {
        if (balance >= 0) {
          asset += balance;
        } else {
          debt += Math.abs(balance);
        }
      }
    }
    
    // Urutkan berdasarkan saldo (terbesar dulu)
    pocketsWithBalance.sort((a, b) => b.balance - a.balance);
    
    // Kelompokkan per tujuan
    const purposeMap = new Map<string, PocketWithBalance[]>();
    
    for (const pocket of pocketsWithBalance) {
      const purposeKey = pocket.purpose === 'custom' && pocket.customPurpose 
        ? pocket.customPurpose 
        : pocket.purpose;
      
      if (!purposeMap.has(purposeKey)) {
        purposeMap.set(purposeKey, []);
      }
      purposeMap.get(purposeKey)!.push(pocket);
    }
    
    // Buat array grup dengan total per grup
    const groupsArray: PocketGroup[] = [];
    const purposeLabels: Record<string, string> = {
      'daily': 'Daily',
      'investment': 'Investment',
      'debt': 'Debt'
    };
    
    for (const [purposeKey, pocketList] of purposeMap.entries()) {
      const total = pocketList.reduce((sum, p) => sum + p.balance, 0);
      groupsArray.push({
        purpose: purposeKey,
        purposeLabel: purposeLabels[purposeKey] || purposeKey,
        pockets: pocketList,
        total
      });
    }
    
    // Urutkan grup: daily, investment, debt, lalu custom alfabetis
    groupsArray.sort((a, b) => {
      const order = ['daily', 'investment', 'debt'];
      const aIdx = order.indexOf(a.purpose);
      const bIdx = order.indexOf(b.purpose);
      
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.purpose.localeCompare(b.purpose);
    });
    
    setGroups(groupsArray);
    setTotalAsset(asset);
    setTotalDebt(debt);
    setTotalBalance(asset - debt);
    setLoading(false);
  };

  const handleAddPocket = () => {
    route('/pockets/new');
  };

  const handlePocketClick = (pocketId: number) => {
    route(`/pockets/${pocketId}`);
  };

  const handleUnarchive = async (pocket: PocketWithBalance, e: Event) => {
    e.stopPropagation(); // Jangan trigger click pocket
    
    // Validasi: cek apakah nama bentrok dengan pocket aktif lain
    const activePockets = await db.pockets.filter(p => !p.archivedAt).toArray();
    const nameConflict = activePockets.find(p => 
      p.name.toLowerCase() === pocket.name.toLowerCase() && p.id !== pocket.id
    );
    
    if (nameConflict) {
      const newName = prompt(
        `Nama "${pocket.name}" sudah digunakan oleh pocket aktif lain.\n\nSilakan masukkan nama baru untuk pocket ini:`,
        pocket.name + ' (pulih)'
      );
      
      if (!newName || newName.trim() === '') {
        return; // User cancel
      }
      
      // Update nama dan unarchive sekaligus
      await db.pockets.update(pocket.id!, { 
        name: newName.trim(),
        archivedAt: undefined 
      });
      
      await loadPockets();
      alert(`Pocket berhasil dipulihkan dengan nama "${newName.trim()}"`);
    } else {
      // Tidak ada konflik, langsung unarchive
      await db.pockets.update(pocket.id!, { archivedAt: undefined });
      await loadPockets();
      alert(`Pocket "${pocket.name}" berhasil dipulihkan`);
    }
  };

  if (loading) {
    return (
      <div class="page">
        <div class="page-header">
          <h1>Pocket</h1>
        </div>
        <div class="loading">
          <p>Memuat data...</p>
        </div>
      </div>
    );
  }

  return (
    <div class="page">
      <div class="page-header">
        <h1>Pocket</h1>
        <button class="btn-primary" onClick={handleAddPocket}>
          + Baru
        </button>
      </div>
      
      <div class="page-content">
        {/* Ringkasan Aset / Utang / Total */}
        <div class="pocket-summary-cards">
          <div class="summary-card">
            <div class="summary-label">Aset</div>
            <div class="summary-value positive">Rp {formatNumber(totalAsset)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-label">Utang</div>
            <div class="summary-value negative">Rp {formatNumber(totalDebt)}</div>
          </div>
          <div class="summary-card">
            <div class="summary-label">Total</div>
            <div class={`summary-value ${totalBalance >= 0 ? 'positive' : 'negative'}`}>
              Rp {formatNumber(totalBalance)}
            </div>
          </div>
        </div>

        {/* Toggle Arsip */}
        <div class="toggle-archived">
          <label>
            <input 
              type="checkbox" 
              checked={showArchived}
              onChange={(e) => setShowArchived((e.target as HTMLInputElement).checked)}
            />
            <span>Tampilkan arsip</span>
          </label>
        </div>

        {/* Daftar Pocket per Grup */}
        {groups.length === 0 ? (
          <div class="empty-state">
            <p>Belum ada pocket</p>
            <button class="btn-primary" onClick={handleAddPocket}>
              + Buat Pocket Pertama
            </button>
          </div>
        ) : (
          groups.map(group => (
            <div key={group.purpose} class="pocket-group">
              <div class="pocket-group-header">
                <h3>{group.purposeLabel}</h3>
                <span class="pocket-group-total">
                  Rp {formatNumber(group.total)}
                </span>
              </div>
              <div class="pocket-list">
                {group.pockets.map(pocket => (
                  <div 
                    key={pocket.id} 
                    class={`pocket-item ${pocket.archivedAt ? 'archived' : ''}`}
                    onClick={() => handlePocketClick(pocket.id!)}
                  >
                    <div class="pocket-item-left">
                      <span class="pocket-emoji">{pocket.emoji}</span>
                      <div class="pocket-info">
                        <div class="pocket-name">
                          {pocket.name}
                          {pocket.archivedAt && <span class="badge-archived">Arsip</span>}
                        </div>
                        {pocket.description && (
                          <div class="pocket-description">{pocket.description}</div>
                        )}
                      </div>
                    </div>
                    <div class="pocket-item-right">
                      <div class={`pocket-balance ${pocket.balance < 0 ? 'negative' : 'positive'}`}>
                        Rp {formatNumber(pocket.balance)}
                      </div>
                      {pocket.archivedAt && (
                        <button 
                          class="btn-secondary btn-sm"
                          onClick={(e) => handleUnarchive(pocket, e)}
                          title="Keluarkan dari arsip"
                        >
                          📤 Pulihkan
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
