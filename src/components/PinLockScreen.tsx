import React, { useCallback, useEffect, useState } from 'react';
import { IconLock } from './Icons';
import { verifyLocalPin } from '../lib/pinLock';
import type { PinLockConfig } from '../lib/types';

interface PinLockScreenProps {
  config: PinLockConfig;
  onUnlock: () => void;
  onResetPinAndClearLocal: () => void;
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export function PinLockScreen({
  config,
  onUnlock,
  onResetPinAndClearLocal
}: PinLockScreenProps): React.ReactElement {
  const [entered, setEntered] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedCount, setFailedCount] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [showResetFlow, setShowResetFlow] = useState(false);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const tryVerify = useCallback(
    async (candidate: string) => {
      const ok = await verifyLocalPin(candidate, config);
      if (ok) {
        setEntered('');
        setErrorMsg(null);
        setFailedCount(0);
        onUnlock();
        return;
      }

      const nextFails = failedCount + 1;
      setFailedCount(nextFails);
      setEntered('');
      if (nextFails >= MAX_ATTEMPTS) {
        setCooldownSec(LOCKOUT_SECONDS);
        setErrorMsg(
          `Terlalu banyak percobaan salah. Tunggu ${LOCKOUT_SECONDS} detik sebelum mencoba lagi.`
        );
      } else {
        setErrorMsg(`PIN salah. Sisa percobaan: ${MAX_ATTEMPTS - nextFails}.`);
      }
    },
    [config, failedCount, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (cooldownSec > 0) return;
      setErrorMsg(null);
      setEntered((prev) => {
        if (prev.length >= config.pinLength) return prev;
        const next = prev + digit;
        if (next.length === config.pinLength) {
          void tryVerify(next);
        }
        return next;
      });
    },
    [config.pinLength, cooldownSec, tryVerify]
  );

  const handleBackspace = useCallback(() => {
    if (cooldownSec > 0) return;
    setEntered((prev) => prev.slice(0, -1));
  }, [cooldownSec]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showResetFlow) return;
      if (e.key >= '0' && e.key <= '9') handleDigit(e.key);
      else if (e.key === 'Backspace') handleBackspace();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace, showResetFlow]);

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#FAF9F6] px-5 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tmd-pin-lock-title"
    >
      <div className="w-full max-w-[360px] flex flex-col items-center text-center space-y-5">
        <div className="flex flex-col items-center gap-2.5">
          <div className="relative">
            <img
              src="./icon-192.png"
              alt="Logo Tabungan Masa Depan"
              width={56}
              height={56}
              className="h-14 w-14 rounded-2xl border border-[#E5E7EB] object-cover shadow-xs"
            />
            <span className="absolute -right-1.5 -bottom-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1B4332] text-white border-2 border-[#FAF9F6]">
              <IconLock className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <h1 id="tmd-pin-lock-title" className="text-lg font-bold text-[#111827]">
              Tabungan Masa Depan Terkunci
            </h1>
            <p className="text-xs text-[#4B5563] mt-0.5">
              Masukkan PIN lokal {config.pinLength} angka untuk membuka tabungan bersama
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 py-1">
          {Array.from({ length: config.pinLength }).map((_, idx) => (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border-2 transition-colors ${
                idx < entered.length
                  ? 'border-[#1B4332] bg-[#1B4332]'
                  : 'border-[#9CA3AF] bg-white'
              }`}
            />
          ))}
        </div>

        {(errorMsg || cooldownSec > 0) && (
          <p role="alert" className="w-full rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-semibold text-[#9F1D2C] tnum">
            {cooldownSec > 0 ? `Tunggu ${cooldownSec} detik sebelum mencoba PIN lagi.` : errorMsg}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 w-full max-w-[276px]">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              disabled={cooldownSec > 0}
              onClick={() => handleDigit(d)}
              className="min-h-[58px] rounded-2xl border border-[#E5E7EB] bg-white text-xl font-bold text-[#111827] shadow-xs hover:bg-[#F3F4F6] active:bg-[#E5E7EB] disabled:opacity-50 tnum"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={cooldownSec > 0 || entered.length === 0}
            onClick={() => setEntered('')}
            className="min-h-[58px] rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] text-xs font-bold text-[#4B5563] disabled:opacity-40"
          >
            Ulangi
          </button>
          <button
            type="button"
            disabled={cooldownSec > 0}
            onClick={() => handleDigit('0')}
            className="min-h-[58px] rounded-2xl border border-[#E5E7EB] bg-white text-xl font-bold text-[#111827] shadow-xs hover:bg-[#F3F4F6] active:bg-[#E5E7EB] disabled:opacity-50 tnum"
          >
            0
          </button>
          <button
            type="button"
            disabled={cooldownSec > 0 || entered.length === 0}
            onClick={handleBackspace}
            className="min-h-[58px] rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] text-sm font-bold text-[#111827] disabled:opacity-40"
          >
            Hapus
          </button>
        </div>

        <div className="w-full pt-2">
          {!showResetFlow ? (
            <button
              type="button"
              onClick={() => setShowResetFlow(true)}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#4B5563] underline hover:text-[#111827]"
            >
              Lupa PIN Lokal?
            </button>
          ) : (
            <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-left space-y-2.5">
              <p className="text-xs font-bold text-[#9F1D2C]">Reset PIN & Cache Lokal</p>
              <p className="text-[11px] leading-relaxed text-[#7F1D1D]">
                Menghapus PIN akan mereset cache lokal di HP ini. Data asli di Google Sheet Bagus & Salsa tetap aman dan akan tersinkron ulang.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResetPinAndClearLocal}
                  className="flex-1 min-h-[42px] rounded-xl bg-[#9F1D2C] px-3 text-xs font-bold text-white"
                >
                  Ya, Reset PIN
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetFlow(false)}
                  className="min-h-[42px] rounded-xl border border-[#D1D5DB] bg-white px-3 text-xs font-bold text-[#111827]"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
