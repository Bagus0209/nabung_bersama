import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditTransferModal } from './components/EditTransferModal';
import {
  IconHistory,
  IconHome,
  IconLock,
  IconRecap,
  IconSend,
  IconSheet
} from './components/Icons';
import { InstallPwaBanner } from './components/InstallPwaBanner';
import { LoginGateScreen } from './components/LoginGateScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { ReceiptLightboxModal } from './components/ReceiptLightboxModal';
import { SettingsModal } from './components/SettingsModal';
import {
  clearLocalSavingsState,
  isCloudConfigured,
  loadDeviceProfile,
  loadLocalSavingsState,
  loadSyncConfig,
  pushActionToGoogleSheet,
  saveDeviceProfile,
  saveLocalSavingsState,
  saveSyncConfig,
  syncFromGoogleSheet
} from './lib/api';
import { getNowTime } from './lib/format';
import {
  clearPinLockConfig,
  loadPinLockConfig,
  savePinLockConfig
} from './lib/pinLock';
import {
  createEmptySavingsState,
  getMonthByRowIndex,
  type GoldInput,
  type NewTransferInput,
  type UpdateMonthRowInput,
  type UpdateTransferInput
} from './lib/savingsEngine';
import type {
  ActiveTab,
  DeviceProfile,
  PinLockConfig,
  SaverMember,
  SavingsState,
  SyncConfig,
  TransferEntry
} from './lib/types';
import { HistoryView } from './views/HistoryView';
import { OverviewView } from './views/OverviewView';
import { RecapView } from './views/RecapView';
import { RecordTransferView } from './views/RecordTransferView';

export function App(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [savings, setSavings] = useState<SavingsState>(() =>
    isCloudConfigured(loadSyncConfig()) ? loadLocalSavingsState() : createEmptySavingsState()
  );
  const [profile, setProfile] = useState<DeviceProfile>(() => loadDeviceProfile());
  const [pinConfig, setPinConfig] = useState<PinLockConfig>(() => loadPinLockConfig());
  const [isLocked, setIsLocked] = useState<boolean>(() => loadPinLockConfig().enabled);

  const [recordMember, setRecordMember] = useState<SaverMember>(profile.activeMember);
  const [preselectedRowIdx, setPreselectedRowIdx] = useState<number | undefined>();
  const [editingTransfer, setEditingTransfer] = useState<TransferEntry | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(
    null
  );

  const hiddenSinceRef = useRef<number | null>(null);
  const lastSyncMsRef = useRef<number>(0);

  const isAuthenticated = isCloudConfigured(syncConfig);

  useEffect(() => {
    if (isAuthenticated) {
      saveLocalSavingsState(savings);
    }
  }, [savings, isAuthenticated]);

  const showTempNotice = useCallback((msg: string) => {
    setBannerNotice(msg);
    window.setTimeout(() => setBannerNotice(null), 3500);
  }, []);

  const logoutAndWipeSession = useCallback((reason?: string) => {
    const emptyCfg: SyncConfig = { scriptUrl: '', secretPin: '' };
    setSyncConfig(emptyCfg);
    saveSyncConfig(emptyCfg);
    clearLocalSavingsState();
    setSavings(createEmptySavingsState());
    setIsSettingsOpen(false);
    setEditingTransfer(null);
    setLightboxImage(null);
    setSyncError(reason || null);
  }, []);

  const performCloudSync = useCallback(
    async (cfg: SyncConfig) => {
      if (!isCloudConfigured(cfg)) return;
      setIsBusy(true);
      setSyncError(null);
      try {
        const res = await syncFromGoogleSheet(cfg);
        lastSyncMsRef.current = Date.now();
        setSavings(res.state);
        const updated: SyncConfig = {
          ...cfg,
          spreadsheetName: res.spreadsheetName || cfg.spreadsheetName,
          spreadsheetUrl: res.spreadsheetUrl || cfg.spreadsheetUrl,
          mainSheetName: res.mainSheetName || cfg.mainSheetName,
          lastSyncedAt: getNowTime()
        };
        setSyncConfig(updated);
        saveSyncConfig(updated);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal menyinkronkan Google Sheet.';
        // Jika PIN sudah diganti / ditolak server, keluarkan sesi dan kembalikan ke layar login
        if (message.toLowerCase().includes('pin rahasia tidak cocok')) {
          logoutAndWipeSession(message);
        } else {
          setSyncError(message);
        }
      } finally {
        setIsBusy(false);
      }
    },
    [logoutAndWipeSession]
  );

  useEffect(() => {
    if (isCloudConfigured(syncConfig)) {
      void performCloudSync(syncConfig);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-sync saat kembali ke aplikasi (HP Bagus <-> HP Salsa) & auto-lock PIN
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSinceRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        if (pinConfig.enabled && pinConfig.autoLockMinutes > 0 && hiddenSinceRef.current !== null) {
          if (Date.now() - hiddenSinceRef.current >= pinConfig.autoLockMinutes * 60_000) {
            setIsLocked(true);
          }
        }
        hiddenSinceRef.current = null;
        if (isCloudConfigured(syncConfig) && Date.now() - lastSyncMsRef.current >= 15_000) {
          void performCloudSync(syncConfig);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pinConfig.enabled, pinConfig.autoLockMinutes, syncConfig, performCloudSync]);

  const handleLogin = async (nextCfg: SyncConfig, member: SaverMember) => {
    setIsBusy(true);
    setSyncError(null);
    try {
      const res = await syncFromGoogleSheet(nextCfg);
      lastSyncMsRef.current = Date.now();
      const nextProfile: DeviceProfile = { activeMember: member };
      setProfile(nextProfile);
      saveDeviceProfile(nextProfile);
      setRecordMember(member);

      const saved: SyncConfig = {
        ...nextCfg,
        spreadsheetName: res.spreadsheetName,
        spreadsheetUrl: res.spreadsheetUrl,
        mainSheetName: res.mainSheetName,
        lastSyncedAt: getNowTime()
      };
      setSavings(res.state);
      saveLocalSavingsState(res.state);
      setSyncConfig(saved);
      saveSyncConfig(saved);
      setActiveTab('overview');
      showTempNotice(`Berhasil masuk sebagai ${member} (${res.spreadsheetName || 'Google Sheet Aktif'}).`);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Login gagal. Pastikan Web App URL dan PIN Rahasia benar.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveAndSyncConfig = async (nextCfg: SyncConfig) => {
    setIsBusy(true);
    setSyncError(null);
    try {
      const res = await syncFromGoogleSheet(nextCfg);
      lastSyncMsRef.current = Date.now();
      setSavings(res.state);
      const saved: SyncConfig = {
        ...nextCfg,
        spreadsheetName: res.spreadsheetName,
        spreadsheetUrl: res.spreadsheetUrl,
        mainSheetName: res.mainSheetName,
        lastSyncedAt: getNowTime()
      };
      setSyncConfig(saved);
      saveSyncConfig(saved);
      setIsSettingsOpen(false);
      showTempNotice(`Tersambung ke Google Sheet: ${res.spreadsheetName || 'Aktif'}`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Koneksi gagal.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleChangeMember = (member: SaverMember) => {
    const next = { activeMember: member };
    setProfile(next);
    saveDeviceProfile(next);
    setRecordMember(member);
  };

  const handleSaveTransfer = async (input: NewTransferInput, receiptBase64?: string) => {
    const id = `tmd_${Date.now()}`;
    const monthLabel = getMonthByRowIndex(savings.months, input.rowIndex)?.monthLabel || '';
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'addTransfer', {
        id,
        date: input.date,
        time: input.time,
        rowIndex: input.rowIndex,
        periodLabel: monthLabel,
        member: input.member,
        kind: input.kind,
        amount: input.amount,
        method: input.method,
        note: input.note,
        receiptBase64,
        receiptFileName: input.receiptFileName
      });
      setSavings(remote);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateTransfer = async (input: UpdateTransferInput) => {
    const monthLabel = getMonthByRowIndex(savings.months, input.rowIndex)?.monthLabel || '';
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'updateTransfer', {
        ...input,
        periodLabel: monthLabel
      });
      setSavings(remote);
      showTempNotice('Catatan transferan dan rekap bulanan berhasil diperbarui.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteTransfer = async (transferId: string) => {
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'deleteTransfer', {
        id: transferId
      });
      setSavings(remote);
      showTempNotice('Transferan dihapus dan angka bulan otomatis disesuaikan.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateMonthRow = async (input: UpdateMonthRowInput) => {
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'updateMonthRow', { ...input });
      setSavings(remote);
      showTempNotice('Angka rekap bulan berhasil disimpan ke Google Sheet.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddGold = async (input: GoldInput) => {
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'addGold', { ...input });
      setSavings(remote);
      showTempNotice('Catatan pembelian emas tersimpan ke Google Sheet.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateGold = async (rowIndex: number, input: GoldInput) => {
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'updateGold', {
        rowIndex,
        ...input
      });
      setSavings(remote);
      showTempNotice('Data konversi emas diperbarui.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteGold = async (rowIndex: number) => {
    setIsBusy(true);
    try {
      const remote = await pushActionToGoogleSheet(syncConfig, 'deleteGold', { rowIndex });
      setSavings(remote);
      showTempNotice('Catatan pembelian emas dihapus.');
    } finally {
      setIsBusy(false);
    }
  };

  // GERBANG LOGIN WAJIB: Tidak bisa melihat halaman utama tanpa Web App URL & PIN Rahasia
  if (!isAuthenticated) {
    return (
      <LoginGateScreen
        initialConfig={syncConfig}
        initialMember={profile.activeMember}
        isBusy={isBusy}
        errorMsg={syncError}
        onLogin={handleLogin}
      />
    );
  }

  // Layar Kunci PIN Lokal (jika diaktifkan pada perangkat)
  if (isLocked && pinConfig.enabled) {
    return (
      <PinLockScreen
        config={pinConfig}
        onUnlock={() => setIsLocked(false)}
        onResetPinAndClearLocal={() => {
          setPinConfig(clearPinLockConfig());
          setIsLocked(false);
          logoutAndWipeSession('PIN lokal direset. Silakan masuk ulang dengan Web App URL dan PIN Rahasia.');
        }}
      />
    );
  }

  const navItems: Array<{ key: ActiveTab; label: string; icon: React.ReactElement }> = [
    { key: 'overview', label: 'Ringkasan', icon: <IconHome className="w-4 h-4" /> },
    { key: 'record', label: 'Input', icon: <IconSend className="w-4 h-4" /> },
    { key: 'history', label: 'Riwayat', icon: <IconHistory className="w-4 h-4" /> },
    { key: 'recap', label: 'Rekap', icon: <IconRecap className="w-4 h-4" /> }
  ];

  return (
    <div className="min-h-dvh w-full flex justify-center bg-[#FAF9F6] md:bg-[#E7E5DF]">
      <div className="w-full md:max-w-[430px] min-h-dvh bg-[#FAF9F6] flex flex-col md:shadow-lg md:border-x md:border-[#D6D3CB]">
        {/* Header Aplikasi */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#EAE8E1] px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon-192.png"
              alt="Logo Tabungan Masa Depan"
              width={34}
              height={34}
              fetchPriority="high"
              className="h-8.5 w-8.5 rounded-xl object-cover shrink-0 border border-[#E5E7EB]"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight text-[#111827] truncate">
                Tabungan Masa Depan
              </h1>
              <p className="text-[10px] font-semibold text-[#4B5563] truncate">
                HP {profile.activeMember} • {syncConfig.spreadsheetName || 'Sheet Terverifikasi'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {pinConfig.enabled && (
              <button
                type="button"
                onClick={() => setIsLocked(true)}
                aria-label="Kunci aplikasi sekarang"
                className="inline-flex min-h-[42px] min-w-[38px] items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] text-[#111827]"
              >
                <IconLock className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void performCloudSync(syncConfig)}
              aria-label="Segarkan data dari Google Sheet"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-2.5 text-xs font-bold text-[#111827]"
            >
              {isBusy ? '...' : 'Sync'}
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold bg-[#ECFDF5] text-[#0D6848] border border-[#A7F3D0]"
            >
              <IconSheet className="w-4 h-4" />
              <span>Akun</span>
            </button>
          </div>
        </header>

        {/* Konten Utama */}
        <main className="flex-1 px-4 pt-4 pb-24">
          <InstallPwaBanner />

          {bannerNotice && (
            <div
              role="status"
              className="mb-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 text-xs font-bold text-[#0D6848]"
            >
              {bannerNotice}
            </div>
          )}

          {syncError && !isSettingsOpen && (
            <div
              role="alert"
              className="mb-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#9F1D2C] flex items-center justify-between gap-2"
            >
              <span>Sinkronisasi gagal: {syncError}</span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="shrink-0 font-bold underline"
              >
                Periksa
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              state={savings}
              activeMember={profile.activeMember}
              onQuickRecord={(member, rowIdx) => {
                setRecordMember(member);
                setPreselectedRowIdx(rowIdx);
                setActiveTab('record');
              }}
              onOpenRecap={() => setActiveTab('recap')}
              onOpenHistory={() => setActiveTab('history')}
            />
          )}

          {activeTab === 'record' && (
            <RecordTransferView
              state={savings}
              defaultMember={recordMember}
              preselectedRowIndex={preselectedRowIdx}
              isBusy={isBusy}
              onSaveTransfer={handleSaveTransfer}
              onPreviewReceipt={(url, caption) => setLightboxImage({ url, caption })}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              months={savings.months}
              transfers={savings.transfers}
              isBusy={isBusy}
              onEditTransfer={(entry) => setEditingTransfer(entry)}
              onDeleteTransfer={handleDeleteTransfer}
              onPreviewReceipt={(url, caption) => setLightboxImage({ url, caption })}
              onGoToRecord={() => {
                setRecordMember(profile.activeMember);
                setActiveTab('record');
              }}
              onGoToRecap={() => setActiveTab('recap')}
            />
          )}

          {activeTab === 'recap' && (
            <RecapView
              state={savings}
              isBusy={isBusy}
              onUpdateMonthRow={handleUpdateMonthRow}
              onAddGold={handleAddGold}
              onUpdateGold={handleUpdateGold}
              onDeleteGold={handleDeleteGold}
            />
          )}
        </main>

        {/* Navigasi Bawah 4 Tab */}
        <nav
          aria-label="Menu utama Tabungan Masa Depan"
          className="fixed bottom-0 left-0 right-0 md:left-1/2 md:right-auto md:-translate-x-1/2 z-30 w-full md:max-w-[430px] bg-white border-t border-[#E5E7EB] px-2 pt-1.5 safe-bottom"
        >
          <div className="grid grid-cols-4 gap-1">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-colors ${
                    active
                      ? 'bg-[#1B4332] font-bold text-white'
                      : 'bg-transparent font-medium text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <SettingsModal
          isOpen={isSettingsOpen}
          config={syncConfig}
          profile={profile}
          pinConfig={pinConfig}
          isSyncing={isBusy}
          syncError={syncError}
          onClose={() => setIsSettingsOpen(false)}
          onSaveAndSync={handleSaveAndSyncConfig}
          onDisconnect={() => logoutAndWipeSession()}
          onChangeMember={handleChangeMember}
          onUpdatePinConfig={(nextPin) => {
            setPinConfig(nextPin);
            savePinLockConfig(nextPin);
          }}
          onDisablePin={() => {
            setPinConfig(clearPinLockConfig());
            setIsLocked(false);
          }}
        />

        <EditTransferModal
          transfer={editingTransfer}
          months={savings.months}
          isBusy={isBusy}
          onClose={() => setEditingTransfer(null)}
          onSave={handleUpdateTransfer}
        />

        <ReceiptLightboxModal
          imageUrl={lightboxImage?.url || null}
          caption={lightboxImage?.caption}
          onClose={() => setLightboxImage(null)}
        />
      </div>
    </div>
  );
}
