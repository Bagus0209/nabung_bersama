export type SaverMember = 'Bagus' | 'Salsa';

export type TransferKind = 'deposit' | 'withdraw';

export interface MonthlyPlanRow {
  rowIndex: number; // 2..26 pada tab "bismillah "
  periodKey: string; // YYYY-MM (2026-01 .. 2028-01)
  monthLabel: string; // misal "Jan 2026"
  monthShort: string; // misal "Jan"
  year: number;
  target: number; // kolom B (default 3.500.000)
  salsa: number; // kolom C
  bagus: number; // kolom D
  total: number; // kolom E (= C + D)
  surplus: number; // kolom F (= max(0, E - B))
}

export interface TransferEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  rowIndex: number; // 2..26
  periodLabel: string; // misal "Nov 2026"
  member: SaverMember;
  kind: TransferKind;
  amount: number;
  method: string;
  note: string;
  receiptFileId?: string;
  receiptUrl?: string;
  receiptPreviewDataUrl?: string;
  receiptFileName?: string;
  createdAt: string;
}

export interface GoldConversion {
  rowIndex: number; // 2..26 pada kolom H..L
  no: number;
  purchaseDate: string; // YYYY-MM-DD
  grams: number;
  goldPrice: number; // harga beli total (Rp)
  buybackPrice: number; // harga buyback (Rp)
}

export interface SavingsState {
  months: MonthlyPlanRow[];
  transfers: TransferEntry[];
  goldConversions: GoldConversion[];
  isSampleData?: boolean;
}

export interface SavingsSummary {
  totalCollected: number; // E27 = SUM(E2:E26)
  totalBagus: number; // SUM(D2:D26)
  totalSalsa: number; // SUM(C2:C26)
  bagusSharePct: number;
  salsaSharePct: number;
  totalTargetAll: number; // B27 = SUM(B2:B26) = 87.500.000
  totalShortfallAll: number; // E28 = B27 - E27
  allProgressPct: number;
  nextYearTarget: number; // B29 = SUM(B2:B14) = 45.500.000
  nextYearShortfall: number; // E29 = B29 - E27
  nextYearProgressPct: number;
  totalGoldGrams: number; // N3 = SUM(J2:J26)
  totalGoldCost: number; // SUM(K2:K26)
  latestBuybackPerGram: number;
  cashInAccount: number; // O3 = totalCollected - totalGoldCost
  monthsMetTarget: number;
  activeMonthsCount: number;
}

export interface SyncConfig {
  scriptUrl: string;
  secretPin: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  mainSheetName?: string;
  lastSyncedAt?: string;
}

export interface DeviceProfile {
  activeMember: SaverMember;
}

export interface PinLockConfig {
  enabled: boolean;
  pinHash: string;
  salt: string;
  pinLength: 4 | 6;
  autoLockMinutes: number;
}

export interface TransferFilter {
  query: string;
  member: 'all' | SaverMember;
  kind: 'all' | TransferKind;
  rowIndex: number | 'all';
}

export type ActiveTab = 'overview' | 'record' | 'history' | 'recap';
