import React, { useState } from 'react';
import { IconEye, IconEyeOff, IconLock } from './Icons';
import { InstallPwaBanner } from './InstallPwaBanner';
import type { SaverMember, SyncConfig } from '../lib/types';

interface LoginGateScreenProps {
  initialConfig: SyncConfig;
  initialMember: SaverMember;
  isBusy: boolean;
  errorMsg: string | null;
  onLogin: (config: SyncConfig, member: SaverMember) => Promise<void>;
}

export function LoginGateScreen({
  initialConfig,
  initialMember,
  isBusy,
  errorMsg,
  onLogin
}: LoginGateScreenProps): React.ReactElement {
  const [scriptUrl, setScriptUrl] = useState(initialConfig.scriptUrl || '');
  const [secretPin, setSecretPin] = useState(initialConfig.secretPin || '');
  const [member, setMember] = useState<SaverMember>(initialMember);
  const [showPin, setShowPin] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanUrl = scriptUrl.trim();
    const cleanPin = secretPin.trim();

    if (!cleanUrl.startsWith('https://script.google.com/')) {
      setLocalError(
        'Masukkan Web App URL Google Apps Script yang valid (diawali https://script.google.com/...).'
      );
      return;
    }
    if (!cleanPin) {
      setLocalError('Masukkan PIN Rahasia Google Sheet terlebih dahulu.');
      return;
    }

    await onLogin(
      {
        scriptUrl: cleanUrl,
        secretPin: cleanPin
      },
      member
    );
  };

  const activeError = localError || errorMsg;

  return (
    <div className="min-h-dvh w-full flex justify-center bg-[#FAF9F6] md:bg-[#E7E5DF]">
      <div className="w-full md:max-w-[430px] min-h-dvh bg-[#FAF9F6] flex flex-col justify-center px-5 py-8 md:shadow-lg md:border-x md:border-[#D6D3CB]">
        <InstallPwaBanner />

        <div className="rounded-3xl bg-white p-6 border border-[#E5E7EB] shadow-xs space-y-5">
          {/* Header Logo & Judul */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="relative">
              <img
                src="./icon-192.png"
                alt="Logo Tabungan Masa Depan"
                width={60}
                height={60}
                fetchPriority="high"
                className="h-15 w-15 rounded-2xl border border-[#E5E7EB] object-cover shadow-xs"
              />
              <span className="absolute -right-1.5 -bottom-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1B4332] text-white border-2 border-white">
                <IconLock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#111827]">
                Tabungan Masa Depan
              </h1>
              <p className="mt-0.5 text-xs text-[#4B5563]">
                Masuk dengan Web App URL & PIN Rahasia Google Sheet untuk membuka data tabungan
              </p>
            </div>
          </div>

          {activeError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs font-semibold text-[#9F1D2C]"
            >
              {activeError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Pilih Identitas Perangkat */}
            <div>
              <span className="block text-xs font-bold text-[#111827] mb-1.5">
                Masuk Sebagai
              </span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Identitas perangkat">
                {(['Bagus', 'Salsa'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMember(m)}
                    aria-pressed={member === m}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                      member === m
                        ? m === 'Bagus'
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-[#9D174D] bg-[#9D174D] text-white'
                        : 'border-[#D1D5DB] bg-[#FAF9F6] text-[#374151]'
                    }`}
                  >
                    HP {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="login-gas-url" className="block text-xs font-bold text-[#111827] mb-1">
                Web App URL Google Sheet
              </label>
              <input
                id="login-gas-url"
                type="url"
                autoComplete="off"
                value={scriptUrl}
                onChange={(e) => setScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full min-h-[46px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#6B7280]"
                required
              />
            </div>

            <div>
              <label htmlFor="login-gas-pin" className="block text-xs font-bold text-[#111827] mb-1">
                PIN Rahasia
              </label>
              <div className="relative flex items-center">
                <input
                  id="login-gas-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={secretPin}
                  onChange={(e) => setSecretPin(e.target.value)}
                  placeholder="Masukkan PIN Rahasia Anda"
                  className="w-full min-h-[46px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] pl-3.5 pr-12 py-2.5 text-sm text-[#111827] placeholder:text-[#6B7280]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  className="absolute right-1 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#E5E7EB]"
                >
                  {showPin ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy || !scriptUrl.trim() || !secretPin.trim()}
              className="w-full min-h-[48px] rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white hover:bg-[#143326] disabled:bg-[#CBD5E1] disabled:text-[#4B5563]"
            >
              {isBusy ? 'Memverifikasi Akses Google Sheet...' : 'Masuk & Buka Tabungan'}
            </button>
          </form>

          <p className="text-[11px] text-center leading-relaxed text-[#6B7280] pt-1 border-t border-[#F3F4F6]">
            Akses dilindungi verifikasi langsung ke Google Sheet Anda. Tanpa Web App URL dan PIN Rahasia yang benar, seluruh data tidak dapat dibuka.
          </p>
        </div>
      </div>
    </div>
  );
}
