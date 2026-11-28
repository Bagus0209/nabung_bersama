import { buildEmptyMonthlyPlan, createEmptySavingsState } from './savingsEngine';
import type {
  DeviceProfile,
  GoldConversion,
  MonthlyPlanRow,
  SavingsState,
  SyncConfig,
  TransferEntry
} from './types';

const STORAGE_STATE_KEY = 'tmd_savings_state_v1';
const STORAGE_CONFIG_KEY = 'tmd_sync_config_v1';
const STORAGE_PROFILE_KEY = 'tmd_device_profile_v1';

export function loadLocalSavingsState(): SavingsState {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return createEmptySavingsState();
    const parsed = JSON.parse(raw) as Partial<SavingsState>;
    return {
      months:
        Array.isArray(parsed.months) && parsed.months.length > 0
          ? parsed.months
          : buildEmptyMonthlyPlan(),
      transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
      goldConversions: Array.isArray(parsed.goldConversions) ? parsed.goldConversions : [],
      isSampleData: false
    };
  } catch {
    return createEmptySavingsState();
  }
}

export function clearLocalSavingsState(): void {
  try {
    localStorage.removeItem(STORAGE_STATE_KEY);
  } catch {
    // Abaikan jika storage terbatas
  }
}

export function saveLocalSavingsState(state: SavingsState): void {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika localStorage penuh
  }
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return { scriptUrl: '', secretPin: '' };
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    return {
      scriptUrl: parsed.scriptUrl || '',
      secretPin: parsed.secretPin || '',
      spreadsheetName: parsed.spreadsheetName,
      spreadsheetUrl: parsed.spreadsheetUrl,
      mainSheetName: parsed.mainSheetName,
      lastSyncedAt: parsed.lastSyncedAt
    };
  } catch {
    return { scriptUrl: '', secretPin: '' };
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
}

export function loadDeviceProfile(): DeviceProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return { activeMember: 'Bagus' };
    const parsed = JSON.parse(raw) as Partial<DeviceProfile>;
    return {
      activeMember: parsed.activeMember === 'Salsa' ? 'Salsa' : 'Bagus'
    };
  } catch {
    return { activeMember: 'Bagus' };
  }
}

export function saveDeviceProfile(profile: DeviceProfile): void {
  localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
}

export function isCloudConfigured(config: SyncConfig): boolean {
  return Boolean(config.scriptUrl.trim() && config.secretPin.trim());
}

interface AppsScriptResponse {
  ok: boolean;
  error?: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  mainSheetName?: string;
  months?: MonthlyPlanRow[];
  transfers?: TransferEntry[];
  goldConversions?: GoldConversion[];
}

async function callAppsScript(
  config: SyncConfig,
  action: string,
  payload?: Record<string, unknown>
): Promise<AppsScriptResponse> {
  const url = config.scriptUrl.trim();
  if (!url.startsWith('https://script.google.com/')) {
    throw new Error(
      'URL harus berupa Web App Google Apps Script yang diawali https://script.google.com/...'
    );
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      token: config.secretPin.trim(),
      action,
      payload: payload || {}
    })
  });

  if (!response.ok) {
    throw new Error(`Google Sheet merespons status HTTP ${response.status}.`);
  }

  const data = (await response.json()) as AppsScriptResponse;
  if (!data.ok) {
    throw new Error(data.error || 'Permintaan ditolak oleh Google Apps Script.');
  }
  return data;
}

export async function syncFromGoogleSheet(config: SyncConfig): Promise<{
  state: SavingsState;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  mainSheetName?: string;
}> {
  const res = await callAppsScript(config, 'syncAll');
  return {
    state: {
      months: Array.isArray(res.months) && res.months.length > 0 ? res.months : buildEmptyMonthlyPlan(),
      transfers: Array.isArray(res.transfers) ? res.transfers : [],
      goldConversions: Array.isArray(res.goldConversions) ? res.goldConversions : [],
      isSampleData: false
    },
    spreadsheetName: res.spreadsheetName,
    spreadsheetUrl: res.spreadsheetUrl,
    mainSheetName: res.mainSheetName
  };
}

export type CloudAction =
  | 'addTransfer'
  | 'updateTransfer'
  | 'deleteTransfer'
  | 'updateMonthRow'
  | 'addGold'
  | 'updateGold'
  | 'deleteGold';

export async function pushActionToGoogleSheet(
  config: SyncConfig,
  action: CloudAction,
  payload: Record<string, unknown>
): Promise<SavingsState> {
  const res = await callAppsScript(config, action, payload);
  return {
    months: Array.isArray(res.months) && res.months.length > 0 ? res.months : buildEmptyMonthlyPlan(),
    transfers: Array.isArray(res.transfers) ? res.transfers : [],
    goldConversions: Array.isArray(res.goldConversions) ? res.goldConversions : [],
    isSampleData: false
  };
}
