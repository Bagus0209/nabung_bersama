import { getNowTime, getTodayIso } from './format';
import type {
  GoldConversion,
  MonthlyPlanRow,
  SaverMember,
  SavingsState,
  SavingsSummary,
  TransferEntry,
  TransferFilter,
  TransferKind
} from './types';

export const FIRST_MONTH_ROW = 2;
export const LAST_MONTH_ROW = 26;
export const START_YEAR = 2026;
export const DEFAULT_MONTHLY_TARGET = 3_500_000;

export const MONTH_SHORTS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
];

export const TRANSFER_METHODS = [
  'Transfer BCA',
  'Transfer Mandiri',
  'Transfer BRI',
  'Transfer SeaBank',
  'BI-Fast',
  'QRIS / E-Wallet',
  'Tunai'
];

export interface NewTransferInput {
  date: string;
  time: string;
  rowIndex: number;
  member: SaverMember;
  kind: TransferKind;
  amount: number;
  method: string;
  note: string;
  receiptPreviewDataUrl?: string;
  receiptFileName?: string;
  receiptUrl?: string;
  receiptFileId?: string;
}

export interface UpdateTransferInput {
  id: string;
  date: string;
  time: string;
  rowIndex: number;
  member: SaverMember;
  kind: TransferKind;
  amount: number;
  method: string;
  note: string;
  receiptPreviewDataUrl?: string;
  receiptFileName?: string;
}

export interface UpdateMonthRowInput {
  rowIndex: number;
  target?: number;
  salsa?: number;
  bagus?: number;
}

export interface GoldInput {
  purchaseDate: string;
  grams: number;
  goldPrice: number;
  buybackPrice: number;
}

export function buildEmptyMonthlyPlan(): MonthlyPlanRow[] {
  const rows: MonthlyPlanRow[] = [];
  for (let i = 0; i <= LAST_MONTH_ROW - FIRST_MONTH_ROW; i++) {
    const rowIndex = FIRST_MONTH_ROW + i;
    const year = START_YEAR + Math.floor(i / 12);
    const monthNum = (i % 12) + 1;
    const monthShort = MONTH_SHORTS[i % 12];
    rows.push({
      rowIndex,
      periodKey: `${year}-${String(monthNum).padStart(2, '0')}`,
      monthLabel: `${monthShort} ${year}`,
      monthShort,
      year,
      target: DEFAULT_MONTHLY_TARGET,
      salsa: 0,
      bagus: 0,
      total: 0,
      surplus: 0
    });
  }
  return rows;
}

export function createEmptySavingsState(): SavingsState {
  return {
    months: buildEmptyMonthlyPlan(),
    transfers: [],
    goldConversions: [],
    isSampleData: false
  };
}

/**
 * Data awal sesuai snapshot tab "bismillah " saat analisis untuk mode pratinjau lokal
 * sebelum pengguna menyambungkan Web App URL Google Sheet.
 */
export function createSampleFromSheet(): SavingsState {
  const months = buildEmptyMonthlyPlan();
  const initialValues: Array<[number, number, number]> = [
    [2, 2_000_000, 3_000_000], // Jan 2026
    [3, 0, 1_581_000], // Feb 2026
    [4, 0, 1_500_000], // Mar 2026
    [5, 1_000_000, 1_600_000], // Apr 2026
    [6, 0, 1_000_000], // Mei 2026
    [7, 2_000_000, 1_000_000], // Jun 2026
    [8, 401_000, 1_000_000], // Jul 2026
    [9, 1_599_000, 1_000_000], // Agu 2026
    [10, -11_999_000, 1_000_000], // Sep 2026
    [11, 3_000_000, 0], // Okt 2026
    [12, 2_000_000, 1_000_000] // Nov 2026
  ];

  const mappedMonths = months.map((row) => {
    const found = initialValues.find(([idx]) => idx === row.rowIndex);
    if (!found) return row;
    const [, salsa, bagus] = found;
    const total = salsa + bagus;
    return {
      ...row,
      salsa,
      bagus,
      total,
      surplus: Math.max(0, total - row.target)
    };
  });

  const goldConversions: GoldConversion[] = [
    {
      rowIndex: 2,
      no: 1,
      purchaseDate: '2026-01-24',
      grams: 2,
      goldPrice: 6_571_000,
      buybackPrice: 2_897_000
    }
  ];

  return {
    months: mappedMonths,
    transfers: [],
    goldConversions,
    isSampleData: true
  };
}

export function findRowIndexForDate(months: MonthlyPlanRow[], isoDate: string): number {
  const prefix = isoDate.slice(0, 7);
  const exact = months.find((m) => m.periodKey === prefix);
  if (exact) return exact.rowIndex;
  if (prefix < (months[0]?.periodKey || '2026-01')) return FIRST_MONTH_ROW;
  return LAST_MONTH_ROW;
}

export function getMonthByRowIndex(
  months: MonthlyPlanRow[],
  rowIndex: number
): MonthlyPlanRow | undefined {
  return months.find((m) => m.rowIndex === rowIndex);
}

export function computeSavingsSummary(state: SavingsState): SavingsSummary {
  const months = state.months.length > 0 ? state.months : buildEmptyMonthlyPlan();

  let totalCollected = 0;
  let totalBagus = 0;
  let totalSalsa = 0;
  let totalTargetAll = 0;
  let nextYearTarget = 0;
  let monthsMetTarget = 0;
  let activeMonthsCount = 0;

  for (const row of months) {
    const rowTotal = row.salsa + row.bagus;
    totalBagus += row.bagus;
    totalSalsa += row.salsa;
    totalCollected += rowTotal;
    totalTargetAll += row.target;
    // Target Tahun Depan = SUM(B2:B14) sesuai rumus Google Sheet
    if (row.rowIndex >= FIRST_MONTH_ROW && row.rowIndex <= 14) {
      nextYearTarget += row.target;
    }
    if (row.salsa !== 0 || row.bagus !== 0) {
      activeMonthsCount += 1;
    }
    if (row.target > 0 && rowTotal >= row.target) {
      monthsMetTarget += 1;
    }
  }

  let totalGoldGrams = 0;
  let totalGoldCost = 0;
  let latestBuybackPerGram = 0;

  for (const g of state.goldConversions) {
    totalGoldGrams += g.grams;
    totalGoldCost += g.goldPrice;
    if (g.buybackPrice > 0) {
      latestBuybackPerGram = g.buybackPrice;
    }
  }

  const cashInAccount = totalCollected - totalGoldCost;
  const totalShortfallAll = Math.max(0, totalTargetAll - totalCollected);
  const nextYearShortfall = Math.max(0, nextYearTarget - totalCollected);

  const allProgressPct =
    totalTargetAll > 0 ? Math.max(0, Math.round((totalCollected / totalTargetAll) * 1000) / 10) : 0;
  const nextYearProgressPct =
    nextYearTarget > 0
      ? Math.max(0, Math.round((totalCollected / nextYearTarget) * 1000) / 10)
      : 0;

  const positiveBase = Math.max(0, totalBagus) + Math.max(0, totalSalsa);
  const bagusSharePct =
    positiveBase > 0 ? Math.round((Math.max(0, totalBagus) / positiveBase) * 100) : 50;
  const salsaSharePct = positiveBase > 0 ? 100 - bagusSharePct : 50;

  return {
    totalCollected,
    totalBagus,
    totalSalsa,
    bagusSharePct,
    salsaSharePct,
    totalTargetAll,
    totalShortfallAll,
    allProgressPct,
    nextYearTarget,
    nextYearShortfall,
    nextYearProgressPct,
    totalGoldGrams: Math.round(totalGoldGrams * 100) / 100,
    totalGoldCost,
    latestBuybackPerGram,
    cashInAccount,
    monthsMetTarget,
    activeMonthsCount
  };
}

function recalcMonth(row: MonthlyPlanRow): MonthlyPlanRow {
  const total = row.salsa + row.bagus;
  return {
    ...row,
    total,
    surplus: Math.max(0, total - row.target)
  };
}

function applyDeltaToMonths(
  months: MonthlyPlanRow[],
  rowIndex: number,
  member: SaverMember,
  delta: number
): MonthlyPlanRow[] {
  return months.map((row) => {
    if (row.rowIndex !== rowIndex) return row;
    return recalcMonth({
      ...row,
      salsa: member === 'Salsa' ? row.salsa + delta : row.salsa,
      bagus: member === 'Bagus' ? row.bagus + delta : row.bagus
    });
  });
}

export function applyAddTransfer(
  state: SavingsState,
  input: NewTransferInput,
  customId?: string
): SavingsState {
  const amount = Math.round(Math.abs(input.amount || 0));
  if (amount <= 0) {
    throw new Error('Nominal transferan harus lebih dari Rp 0.');
  }
  const monthRow = getMonthByRowIndex(state.months, input.rowIndex);
  if (!monthRow) {
    throw new Error('Periode bulan tidak valid.');
  }

  const delta = input.kind === 'withdraw' ? -amount : amount;
  const updatedMonths = applyDeltaToMonths(state.months, input.rowIndex, input.member, delta);

  const entry: TransferEntry = {
    id: customId || `tmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: input.date || getTodayIso(),
    time: input.time || getNowTime(),
    rowIndex: input.rowIndex,
    periodLabel: monthRow.monthLabel,
    member: input.member,
    kind: input.kind,
    amount,
    method: input.method.trim() || 'Transfer Bank',
    note: input.note.trim(),
    receiptPreviewDataUrl: input.receiptPreviewDataUrl,
    receiptFileName: input.receiptFileName,
    receiptUrl: input.receiptUrl,
    receiptFileId: input.receiptFileId,
    createdAt: new Date().toISOString()
  };

  return {
    ...state,
    months: updatedMonths,
    transfers: [entry, ...state.transfers]
  };
}

export function applyUpdateTransfer(
  state: SavingsState,
  input: UpdateTransferInput
): SavingsState {
  const existing = state.transfers.find((t) => t.id === input.id);
  if (!existing) {
    throw new Error('Catatan transferan yang akan diubah tidak ditemukan.');
  }
  const amount = Math.round(Math.abs(input.amount || 0));
  if (amount <= 0) {
    throw new Error('Nominal transferan harus lebih dari Rp 0.');
  }
  const nextMonth = getMonthByRowIndex(state.months, input.rowIndex);
  if (!nextMonth) {
    throw new Error('Periode bulan tidak valid.');
  }

  // 1. Batalkan delta transferan lama
  const revertDelta = existing.kind === 'withdraw' ? existing.amount : -existing.amount;
  let nextMonths = applyDeltaToMonths(state.months, existing.rowIndex, existing.member, revertDelta);

  // 2. Terapkan delta transferan baru
  const applyDelta = input.kind === 'withdraw' ? -amount : amount;
  nextMonths = applyDeltaToMonths(nextMonths, input.rowIndex, input.member, applyDelta);

  const updatedEntry: TransferEntry = {
    ...existing,
    date: input.date || existing.date,
    time: input.time || existing.time,
    rowIndex: input.rowIndex,
    periodLabel: nextMonth.monthLabel,
    member: input.member,
    kind: input.kind,
    amount,
    method: input.method.trim() || 'Transfer Bank',
    note: input.note.trim(),
    receiptPreviewDataUrl: input.receiptPreviewDataUrl ?? existing.receiptPreviewDataUrl,
    receiptFileName: input.receiptFileName ?? existing.receiptFileName
  };

  return {
    ...state,
    months: nextMonths,
    transfers: state.transfers.map((t) => (t.id === input.id ? updatedEntry : t))
  };
}

export function applyDeleteTransfer(state: SavingsState, transferId: string): SavingsState {
  const target = state.transfers.find((t) => t.id === transferId);
  if (!target) return state;

  const revertDelta = target.kind === 'withdraw' ? target.amount : -target.amount;
  const nextMonths = applyDeltaToMonths(state.months, target.rowIndex, target.member, revertDelta);

  return {
    ...state,
    months: nextMonths,
    transfers: state.transfers.filter((t) => t.id !== transferId)
  };
}

export function applyUpdateMonthRow(
  state: SavingsState,
  input: UpdateMonthRowInput
): SavingsState {
  const exists = state.months.some((m) => m.rowIndex === input.rowIndex);
  if (!exists) {
    throw new Error('Baris bulan tidak ditemukan.');
  }

  const nextMonths = state.months.map((row) => {
    if (row.rowIndex !== input.rowIndex) return row;
    return recalcMonth({
      ...row,
      target:
        typeof input.target === 'number' && Number.isFinite(input.target)
          ? Math.max(0, Math.round(input.target))
          : row.target,
      salsa:
        typeof input.salsa === 'number' && Number.isFinite(input.salsa)
          ? Math.round(input.salsa)
          : row.salsa,
      bagus:
        typeof input.bagus === 'number' && Number.isFinite(input.bagus)
          ? Math.round(input.bagus)
          : row.bagus
    });
  });

  return {
    ...state,
    months: nextMonths
  };
}

export function applyAddGold(state: SavingsState, input: GoldInput): SavingsState {
  const grams = Number(input.grams) || 0;
  const goldPrice = Math.round(Math.abs(input.goldPrice || 0));
  const buybackPrice = Math.round(Math.abs(input.buybackPrice || 0));

  if (grams <= 0 || goldPrice <= 0) {
    throw new Error('Gram emas dan harga beli wajib lebih dari 0.');
  }

  const usedRows = new Set(state.goldConversions.map((g) => g.rowIndex));
  let freeRow = -1;
  for (let r = FIRST_MONTH_ROW; r <= LAST_MONTH_ROW; r++) {
    if (!usedRows.has(r)) {
      freeRow = r;
      break;
    }
  }
  if (freeRow === -1) {
    throw new Error('Slot baris konversi emas (baris 2-26) sudah penuh.');
  }

  const entry: GoldConversion = {
    rowIndex: freeRow,
    no: state.goldConversions.length + 1,
    purchaseDate: input.purchaseDate || getTodayIso(),
    grams,
    goldPrice,
    buybackPrice
  };

  return {
    ...state,
    goldConversions: [...state.goldConversions, entry]
  };
}

export function applyUpdateGold(
  state: SavingsState,
  rowIndex: number,
  input: GoldInput
): SavingsState {
  const grams = Number(input.grams) || 0;
  const goldPrice = Math.round(Math.abs(input.goldPrice || 0));
  const buybackPrice = Math.round(Math.abs(input.buybackPrice || 0));

  if (grams <= 0 || goldPrice <= 0) {
    throw new Error('Gram emas dan harga beli wajib lebih dari 0.');
  }

  return {
    ...state,
    goldConversions: state.goldConversions.map((g) =>
      g.rowIndex === rowIndex
        ? {
            ...g,
            purchaseDate: input.purchaseDate || g.purchaseDate,
            grams,
            goldPrice,
            buybackPrice
          }
        : g
    )
  };
}

export function applyDeleteGold(state: SavingsState, rowIndex: number): SavingsState {
  return {
    ...state,
    goldConversions: state.goldConversions.filter((g) => g.rowIndex !== rowIndex)
  };
}

export function filterTransfers(
  transfers: TransferEntry[],
  filter: TransferFilter
): { items: TransferEntry[]; totalDeposit: number; totalWithdraw: number; net: number } {
  const q = filter.query.trim().toLowerCase();
  const digitsQ = filter.query.replace(/[^\d]/g, '');

  const matched = transfers.filter((tr) => {
    if (filter.member !== 'all' && tr.member !== filter.member) return false;
    if (filter.kind !== 'all' && tr.kind !== filter.kind) return false;
    if (filter.rowIndex !== 'all' && tr.rowIndex !== filter.rowIndex) return false;

    if (q) {
      const hay = `${tr.member} ${tr.periodLabel} ${tr.method} ${tr.note} ${tr.date}`.toLowerCase();
      const amountMatch = digitsQ.length >= 2 && String(tr.amount).includes(digitsQ);
      if (!hay.includes(q) && !amountMatch) return false;
    }

    return true;
  });

  const sorted = matched
    .slice()
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  let totalDeposit = 0;
  let totalWithdraw = 0;
  for (const t of sorted) {
    if (t.kind === 'deposit') totalDeposit += t.amount;
    else totalWithdraw += t.amount;
  }

  return {
    items: sorted,
    totalDeposit,
    totalWithdraw,
    net: totalDeposit - totalWithdraw
  };
}
