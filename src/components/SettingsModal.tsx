import React, { useEffect, useState } from 'react';
import { IconClose, IconLock, IconSheet } from './Icons';
import { isCloudConfigured } from '../lib/api';
import { createPinLockConfig, verifyLocalPin } from '../lib/pinLock';
import { checkPwaUpdateNow } from '../lib/pwaUpdater';
import type { DeviceProfile, PinLockConfig, SaverMember, SyncConfig } from '../lib/types';

interface SettingsModalProps {
  isOpen: boolean;
  config: SyncConfig;
  profile: DeviceProfile;
  pinConfig: PinLockConfig;
  isSyncing: boolean;
  syncError: string | null;
  onClose: () => void;
  onSaveAndSync: (nextConfig: SyncConfig) => Promise<void>;
  onDisconnect: () => void;
  onChangeMember: (member: SaverMember) => void;
  onUpdatePinConfig: (nextPin: PinLockConfig) => void;
  onDisablePin: () => void;
  onResetSampleData: () => void;
}

type PinFormMode = 'idle' | 'setup' | 'change' | 'disable';

export function SettingsModal({
  isOpen,
  config,
  profile,
  pinConfig,
  isSyncing,
  syncError,
  onClose,
  onSaveAndSync,
  onDisconnect,
  onChangeMember,
  onUpdatePinConfig,
  onDisablePin,
  onResetSampleData
}: SettingsModalProps): React.ReactElement | null {
  const [scriptUrl, setScriptUrl] = useState(config.scriptUrl);
  const [secretPin, setSecretPin] = useState(config.secretPin);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // PIN Lokal
  const [pinMode, setPinMode] = useState<PinFormMode>('idle');
  const [pinLength, setPinLength] = useState<4 | 6>(pinConfig.pinLength);
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(pinConfig.autoLockMinutes);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setScriptUrl(config.scriptUrl);
    setSecretPin(config.secretPin);
    setPinMode('idle');
    setPinLength(pinConfig.pinLength);
    setAutoLockMinutes(pinConfig.autoLockMinutes);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinMsg(null);
    setUpdateMsg(null);
  }, [config, pinConfig, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const connected = isCloudConfigured(config);

  const handleSubmitCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveAndSync({
      ...config,
      scriptUrl: scriptUrl.trim(),
      secretPin: secretPin.trim()
    });
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (pinMode === 'change' || pinMode === 'disable') {
      const ok = await verifyLocalPin(currentPin, pinConfig);
      if (!ok) {
        setPinMsg({ type: 'err', text: 'PIN lama tidak cocok.' });
        return;
      }
      if (pinMode === 'disable') {
        onDisablePin();
        setPinMode('idle');
        setCurrentPin('');
        setPinMsg({ type: 'ok', text: 'Kunci PIN lokal dinonaktifkan.' });
        return;
      }
    }

    const cleanNew = newPin.replace(/[^\d]/g, '');
    const cleanConf = confirmPin.replace(/[^\d]/g, '');
    if (cleanNew.length !== pinLength) {
      setPinMsg({ type: 'err', text: `PIN baru harus tepat ${pinLength} angka.` });
      return;
    }
    if (cleanNew !== cleanConf) {
      setPinMsg({ type: 'err', text: 'Konfirmasi PIN baru tidak sama.' });
      return;
    }

    try {
      const next = await createPinLockConfig(cleanNew, pinLength, autoLockMinutes);
      onUpdatePinConfig(next);
      setPinMode('idle');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg({ type: 'ok', text: `Kunci PIN lokal (${pinLength} digit) berhasil diaktifkan.` });
    } catch (err) {
      setPinMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan PIN.'
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#111827]/60 p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tmd-settings-title"
    >
      <div className="w-full md:max-w-[430px] max-h-[92dvh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-white p-5 shadow-xl border border-[#E5E7EB]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1B4332] text-white">
              <IconSheet className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="tmd-settings-title" className="text-base font-bold text-[#111827] truncate">
                Pengaturan & Koneksi Sheet
              </h2>
              <p className="text-xs text-[#4B5563] truncate">
                Profil HP, sinkronisasi Google Sheet, & PIN lokal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6]"
          >
            <IconClose />
          </button>
        </div>

        {/* Identitas Perangkat (HP Bagus / HP Salsa) */}
        <section className="mt-4 space-y-2">
          <p className="text-xs font-bold text-[#111827]">Identitas Perangkat Ini</p>
          <p className="text-[11px] text-[#4B5563]">
            Pilih nama pengguna utama di HP ini agar form input transferan otomatis memilih nama Anda.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(['Bagus', 'Salsa'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeMember(m)}
                className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                  profile.activeMember === m
                    ? m === 'Bagus'
                      ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                      : 'border-[#9D174D] bg-[#9D174D] text-white'
                    : 'border-[#D1D5DB] bg-white text-[#374151]'
                }`}
              >
                HP {m}
              </button>
            ))}
          </div>
        </section>

        {/* Koneksi Google Sheet Tabungan Bersama */}
        <form onSubmit={handleSubmitCloud} className="mt-5 pt-4 border-t border-[#E5E7EB] space-y-3">
          <p className="text-xs font-bold text-[#111827]">Koneksi Google Sheet Tabungan Bersama</p>

          {connected && config.spreadsheetName && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-xs text-[#0D6848]">
              <p className="font-bold">Terhubung ke: {config.spreadsheetName}</p>
              {config.mainSheetName && (
                <p className="mt-0.5">Tab utama: {config.mainSheetName}</p>
              )}
              {config.lastSyncedAt && (
                <p className="mt-0.5">Sinkron terakhir: {config.lastSyncedAt}</p>
              )}
              {config.spreadsheetUrl && (
                <a
                  href={config.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block font-bold underline"
                >
                  Buka Google Sheet di Tab Baru
                </a>
              )}
            </div>
          )}

          {syncError && (
            <div role="alert" className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#9F1D2C]">
              <p className="font-bold">Koneksi Google Sheet Gagal</p>
              <p className="mt-1">{syncError}</p>
            </div>
          )}

          <div>
            <label htmlFor="tmd-gas-url" className="block text-xs font-bold text-[#111827] mb-1">
              Web App URL Google Apps Script
            </label>
            <input
              id="tmd-gas-url"
              type="url"
              value={scriptUrl}
              onChange={(e) => setScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 py-2 text-sm text-[#111827]"
              required
            />
          </div>

          <div>
            <label htmlFor="tmd-gas-pin" className="block text-xs font-bold text-[#111827] mb-1">
              PIN Rahasia Google Sheet (Bagus & Salsa)
            </label>
            <input
              id="tmd-gas-pin"
              type="password"
              value={secretPin}
              onChange={(e) => setSecretPin(e.target.value)}
              placeholder="Masukkan DEFAULT_SECRET_PIN dari Code.gs"
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 py-2 text-sm text-[#111827]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSyncing || !scriptUrl.trim() || !secretPin.trim()}
            className="w-full min-h-[46px] rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#143326] disabled:bg-[#CBD5E1] disabled:text-[#4B5563]"
          >
            {isSyncing ? 'Menghubungkan ke Google Sheet...' : 'Simpan & Sinkronkan Google Sheet'}
          </button>

          {connected && (
            <button
              type="button"
              onClick={onDisconnect}
              className="w-full min-h-[42px] rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#4B5563]"
            >
              Putuskan Koneksi Cloud
            </button>
          )}
        </form>

        {/* Kunci PIN Lokal */}
        <section className="mt-5 pt-4 border-t border-[#E5E7EB] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <IconLock className="w-4 h-4 text-[#1B4332]" />
              <p className="text-xs font-bold text-[#111827]">Kunci PIN Lokal Perangkat</p>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                pinConfig.enabled
                  ? 'bg-[#ECFDF5] text-[#0D6848] border-[#A7F3D0]'
                  : 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
              }`}
            >
              {pinConfig.enabled ? `Aktif (${pinConfig.pinLength} Digit)` : 'Nonaktif'}
            </span>
          </div>

          {pinMsg && (
            <p
              role={pinMsg.type === 'err' ? 'alert' : 'status'}
              className={`rounded-xl border p-2.5 text-xs font-semibold ${
                pinMsg.type === 'err'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#9F1D2C]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#0D6848]'
              }`}
            >
              {pinMsg.text}
            </p>
          )}

          {pinMode === 'idle' ? (
            !pinConfig.enabled ? (
              <button
                type="button"
                onClick={() => setPinMode('setup')}
                className="w-full min-h-[44px] rounded-xl border border-[#1B4332] bg-[#ECFDF5] px-3 text-xs font-bold text-[#1B4332]"
              >
                Aktifkan Kunci PIN Lokal
              </button>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { mins: 0, label: 'Saat dibuka' },
                    { mins: 1, label: '1 menit' },
                    { mins: 5, label: '5 menit' }
                  ].map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      onClick={() => {
                        setAutoLockMinutes(opt.mins);
                        onUpdatePinConfig({ ...pinConfig, autoLockMinutes: opt.mins });
                      }}
                      className={`min-h-[38px] rounded-lg border text-[11px] font-bold ${
                        autoLockMinutes === opt.mins
                          ? 'border-[#1B4332] bg-[#1B4332] text-white'
                          : 'border-[#D1D5DB] bg-white text-[#4B5563]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPinMode('change')}
                    className="min-h-[42px] rounded-xl border border-[#D1D5DB] bg-white text-xs font-bold text-[#111827]"
                  >
                    Ubah PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => setPinMode('disable')}
                    className="min-h-[42px] rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#9F1D2C]"
                  >
                    Matikan PIN
                  </button>
                </div>
              </div>
            )
          ) : (
            <form onSubmit={handleSavePin} className="rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] p-3 space-y-2.5">
              {(pinMode === 'change' || pinMode === 'disable') && (
                <div>
                  <label htmlFor="tmd-pin-old" className="block text-[11px] font-bold text-[#111827] mb-1">
                    PIN Lama ({pinConfig.pinLength} angka)
                  </label>
                  <input
                    id="tmd-pin-old"
                    type="password"
                    inputMode="numeric"
                    maxLength={pinConfig.pinLength}
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white px-3 text-sm font-bold tracking-widest tnum"
                    required
                  />
                </div>
              )}

              {pinMode !== 'disable' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {([4, 6] as const).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => {
                          setPinLength(len);
                          setNewPin('');
                          setConfirmPin('');
                        }}
                        className={`min-h-[38px] rounded-lg border text-xs font-bold ${
                          pinLength === len
                            ? 'border-[#1B4332] bg-[#1B4332] text-white'
                            : 'border-[#D1D5DB] bg-white text-[#4B5563]'
                        }`}
                      >
                        {len} Digit
                      </button>
                    ))}
                  </div>
                  <div>
                    <label htmlFor="tmd-pin-new" className="block text-[11px] font-bold text-[#111827] mb-1">
                      PIN Baru ({pinLength} angka)
                    </label>
                    <input
                      id="tmd-pin-new"
                      type="password"
                      inputMode="numeric"
                      maxLength={pinLength}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/[^\d]/g, ''))}
                      className="w-full min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white px-3 text-sm font-bold tracking-widest tnum"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="tmd-pin-conf" className="block text-[11px] font-bold text-[#111827] mb-1">
                      Ulangi PIN Baru
                    </label>
                    <input
                      id="tmd-pin-conf"
                      type="password"
                      inputMode="numeric"
                      maxLength={pinLength}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/[^\d]/g, ''))}
                      className="w-full min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white px-3 text-sm font-bold tracking-widest tnum"
                      required
                    />
                  </div>
                </>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPinMode('idle')}
                  className="min-h-[42px] rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-bold text-[#111827]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`flex-1 min-h-[42px] rounded-lg px-3 text-xs font-bold text-white ${
                    pinMode === 'disable' ? 'bg-[#9F1D2C]' : 'bg-[#1B4332]'
                  }`}
                >
                  {pinMode === 'disable' ? 'Konfirmasi Matikan PIN' : 'Simpan PIN'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Pembaruan Aplikasi & Pratinjau */}
        <section className="mt-5 pt-4 border-t border-[#E5E7EB] space-y-2">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={async () => {
              setCheckingUpdate(true);
              setUpdateMsg(null);
              const res = await checkPwaUpdateNow();
              setCheckingUpdate(false);
              setUpdateMsg(
                res === 'updating'
                  ? 'Pembaruan ditemukan, memuat ulang tampilan baru...'
                  : 'Aplikasi sudah memakai versi terbaru.'
              );
            }}
            className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-xs font-bold text-[#1B4332]"
          >
            {checkingUpdate ? 'Memeriksa Pembaruan...' : 'Cek Pembaruan Tampilan Aplikasi'}
          </button>
          {updateMsg && (
            <p role="status" className="text-[11px] font-semibold text-[#0D6848] px-1">
              {updateMsg}
            </p>
          )}

          {!connected && (
            <button
              type="button"
              onClick={() => {
                onResetSampleData();
                onClose();
              }}
              className="w-full min-h-[42px] rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#4B5563]"
            >
              Muat Ulang Snapshot Awal Google Sheet (Mode Lokal)
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
