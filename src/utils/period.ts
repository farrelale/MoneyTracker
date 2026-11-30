export interface Period {
  start: string; // 'YYYY-MM-DD'
  end: string;   // 'YYYY-MM-DD'
}

/**
 * Hitung periode bulanan berdasarkan tanggal mulai custom
 * Menangani kasus tanggal 29-31 dan Februari
 */
export function getCurrentPeriod(startDay: number): Period {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-11
  const day = today.getDate();
  
  let periodStart: Date;
  
  if (day >= startDay) {
    // Periode berjalan: startDay bulan ini
    periodStart = new Date(year, month, startDay);
  } else {
    // Belum sampai startDay, berarti masih periode bulan lalu
    periodStart = new Date(year, month - 1, startDay);
  }
  
  // Handle tanggal tidak valid (misal 31 Feb → auto adjust ke hari terakhir bulan tersebut)
  const targetMonth = day >= startDay ? month : month - 1;
  const originalDate = periodStart.getDate();
  
  if (originalDate !== startDay) {
    // JavaScript auto-adjust jika tanggal tidak valid
    // Ambil hari terakhir dari bulan target
    periodStart = new Date(year, targetMonth + 1, 0);
  }
  
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);
  periodEnd.setDate(periodEnd.getDate() - 1);
  
  return {
    start: periodStart.toISOString().split('T')[0],
    end: periodEnd.toISOString().split('T')[0]
  };
}

/**
 * Hitung periode minggu ini (Senin - Minggu)
 */
export function getCurrentWeek(): Period {
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0=Minggu, 1=Senin, ..., 6=Sabtu
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // offset ke Senin
  
  const monday = new Date(today);
  monday.setDate(today.getDate() + diff);
  
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  
  return {
    start: monday.toISOString().split('T')[0],
    end: sunday.toISOString().split('T')[0]
  };
}

/**
 * Hitung tahun ini
 */
export function getCurrentYear(): Period {
  const year = new Date().getFullYear();
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`
  };
}

/**
 * Navigasi periode: periode berikutnya
 */
export function getNextPeriod(period: Period, type: 'week' | 'month' | 'year', _startDay: number = 1): Period {
  if (type === 'week') {
    const nextStart = new Date(period.start);
    nextStart.setDate(nextStart.getDate() + 7);
    
    const nextEnd = new Date(nextStart);
    nextEnd.setDate(nextStart.getDate() + 6);
    
    return {
      start: nextStart.toISOString().split('T')[0],
      end: nextEnd.toISOString().split('T')[0]
    };
  }
  
  if (type === 'month') {
    const nextStart = new Date(period.start);
    nextStart.setMonth(nextStart.getMonth() + 1);
    
    const nextEnd = new Date(nextStart);
    nextEnd.setMonth(nextEnd.getMonth() + 1);
    nextEnd.setDate(nextEnd.getDate() - 1);
    
    return {
      start: nextStart.toISOString().split('T')[0],
      end: nextEnd.toISOString().split('T')[0]
    };
  }
  
  // year
  const year = parseInt(period.start.split('-')[0]) + 1;
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`
  };
}

/**
 * Navigasi periode: periode sebelumnya
 */
export function getPrevPeriod(period: Period, type: 'week' | 'month' | 'year', _startDay: number = 1): Period {
  if (type === 'week') {
    const prevStart = new Date(period.start);
    prevStart.setDate(prevStart.getDate() - 7);
    
    const prevEnd = new Date(prevStart);
    prevEnd.setDate(prevStart.getDate() + 6);
    
    return {
      start: prevStart.toISOString().split('T')[0],
      end: prevEnd.toISOString().split('T')[0]
    };
  }
  
  if (type === 'month') {
    const prevStart = new Date(period.start);
    prevStart.setMonth(prevStart.getMonth() - 1);
    
    const prevEnd = new Date(prevStart);
    prevEnd.setMonth(prevEnd.getMonth() + 1);
    prevEnd.setDate(prevEnd.getDate() - 1);
    
    return {
      start: prevStart.toISOString().split('T')[0],
      end: prevEnd.toISOString().split('T')[0]
    };
  }
  
  // year
  const year = parseInt(period.start.split('-')[0]) - 1;
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`
  };
}

/**
 * Format label periode untuk tampilan
 */
export function formatPeriodLabel(period: Period, type: 'week' | 'month' | 'year'): string {
  if (type === 'week') {
    const start = new Date(period.start);
    const end = new Date(period.end);
    
    const startDay = start.getDate();
    const endDay = end.getDate();
    const startMonth = start.toLocaleDateString('id-ID', { month: 'short' });
    const endMonth = end.toLocaleDateString('id-ID', { month: 'short' });
    
    if (startMonth === endMonth) {
      return `${startDay} - ${endDay} ${startMonth}`;
    } else {
      return `${startDay} ${startMonth} - ${endDay} ${endMonth}`;
    }
  }
  
  if (type === 'month') {
    const start = new Date(period.start);
    const end = new Date(period.end);
    
    const startDay = start.getDate();
    const endDay = end.getDate();
    const startMonth = start.toLocaleDateString('id-ID', { month: 'short' });
    const endMonth = end.toLocaleDateString('id-ID', { month: 'short' });
    
    if (startMonth === endMonth) {
      return startMonth;
    } else {
      return `${startDay} ${startMonth} - ${endDay} ${endMonth}`;
    }
  }
  
  // year
  return period.start.split('-')[0];
}

/**
 * Format label periode dengan tahun lengkap untuk tampilan Home
 */
export function formatPeriodLabelFull(start: string, end: string): string {
  const startDate = new Date(start);
  const endDate = new Date(end);
  
  const startDay = startDate.getDate();
  const endDay = endDate.getDate();
  const startMonth = startDate.toLocaleDateString('id-ID', { month: 'short' });
  const endMonth = endDate.toLocaleDateString('id-ID', { month: 'short' });
  const startYear = startDate.getFullYear();
  const endYear = endDate.getFullYear();
  
  // Jika tahun sama
  if (startYear === endYear) {
    if (startMonth === endMonth) {
      return `Periode ${startDay} - ${endDay} ${startMonth} ${startYear}`;
    } else {
      return `Periode ${startDay} ${startMonth} - ${endDay} ${endMonth} ${startYear}`;
    }
  } else {
    // Tahun berbeda
    return `Periode ${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
  }
}
