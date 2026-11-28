import React, { useState } from 'react';
import { IconEye, IconEyeOff, IconGold } from '../components/Icons';
import { formatGrams, formatRupiah, getTodayIso } from '../lib/format';
import {
  computeSavingsSummary,
  findRowIndexForDate,
  getMonthByRowIndex
} from '../lib/savingsEngine';
import type { SaverMember, SavingsState } from '../lib/types';

interface OverviewViewProps {
  state: SavingsState;
  activeMember: SaverMember;
  cloudConnected: boolean;
  onQuickRecord: (member: SaverMember, rowIndex?: number) => void;
  onOpenRecap: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

export function OverviewView({
  state,
  activeMember,
  cloudConnected,
  onQuickRecord,
  onOpenRecap,
  onOpenHistory,
  onOpenSettings
}: OverviewViewProps): React.ReactElement {
  const [hideAmounts, setHideAmounts] = useState(false);

  const summary = computeSavingsSummary(state);
  const currentRowIdx = findRowIndexForDate(state.months, getTodayIso());
  const currentMonth = getMonthByRowIndex(state.months, currentRowIdx) || state.months[0];

  const maskRp = (val: number, showPlus = false) =>
    hideAmounts ? 'Rp ••••••••' : formatRupiah(val, showPlus);

  const monthPct =
    currentMonth && currentMonth.target > 0
      ? Math.max(0, Math.round((currentMonth.total / currentMonth.target) * 100))
      : 0;
  const monthShortfall = currentMonth
    ? Math.max(0, currentMonth.target - currentMonth.total)
    : 0;

  return (
    <div className="space-y-4">
      {/* Banner status koneksi jika masih mode pratinjau lokal */}
      {!cloudConnected && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#92400E]">Mode Pratinjau Lokal</p>
            <p className="text-[11px] text-[#78350F]">
              Sambungkan Google Sheet Anda agar HP Bagus & Salsa otomatis sinkron.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[38px] shrink-0 rounded-xl bg-[#92400E] px-3 text-[11px] font-bold text-white"
          >
            Sambungkan
          </button>
        </div>
      )}

      {/* Hero Card Total Tabungan Bersama */}
      <section
        aria-label="Total Tabungan Masa Depan"
        className="rounded-3xl bg-[#1B4332] text-white p-5 shadow-sm border border-[#2D6A4F] space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#B7E4C7]">Total Terkumpul (Bagus & Salsa)</p>
            <p className="mt-1 text-[28px] leading-tight font-bold tracking-tight tnum">
              {maskRp(summary.totalCollected)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHideAmounts((v) => !v)}
            aria-label={hideAmounts ? 'Tampilkan nominal tabungan' : 'Sembunyikan nominal tabungan'}
            className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            {hideAmounts ? <IconEyeOff className="w-5 h-5" /> : <IconEye className="w-5 h-5" />}
          </button>
        </div>

        {/* Rincian Di Rekening vs Konversi Emas */}
        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <p className="text-[11px] text-[#D8F3DC]">Dana di Rekening</p>
            <p className="mt-0.5 text-sm font-bold text-white tnum">
              {maskRp(summary.cashInAccount)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#E9B949]/20 border border-[#E9B949]/40 px-3 py-2.5">
            <div className="flex items-center gap-1 text-[11px] text-[#FDE68A]">
              <IconGold className="w-3.5 h-3.5 shrink-0" />
              <span>Konversi Emas</span>
            </div>
            <p className="mt-0.5 text-sm font-bold text-white tnum">
              {hideAmounts ? '•• gr' : formatGrams(summary.totalGoldGrams)}
            </p>
            <p className="text-[10px] text-[#FDE68A] tnum">
              Nilai beli: {maskRp(summary.totalGoldCost)}
            </p>
          </div>
        </div>
      </section>

      {/* Aksi Cepat 2 Orang */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onQuickRecord('Bagus', currentRowIdx)}
          className={`min-h-[48px] rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-colors border ${
            activeMember === 'Bagus'
              ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
              : 'bg-white text-[#0F4C81] border-[#BFDBFE] hover:bg-[#EFF6FF]'
          }`}
        >
          + Catat Transfer Bagus
        </button>
        <button
          type="button"
          onClick={() => onQuickRecord('Salsa', currentRowIdx)}
          className={`min-h-[48px] rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-colors border ${
            activeMember === 'Salsa'
              ? 'bg-[#9D174D] text-white border-[#9D174D]'
              : 'bg-white text-[#9D174D] border-[#FBCFE8] hover:bg-[#FDF2F8]'
          }`}
        >
          + Catat Transfer Salsa
        </button>
      </div>

      {/* Status Bulan Berjalan */}
      {currentMonth && (
        <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-[#111827]">
                Target Bulanan ({currentMonth.monthLabel})
              </h2>
              <p className="text-[11px] text-[#4B5563] tnum">
                Target {maskRp(currentMonth.target)}
              </p>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold tnum ${
                currentMonth.total >= currentMonth.target
                  ? 'bg-[#ECFDF5] text-[#0D6848] border-[#A7F3D0]'
                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
              }`}
            >
              {currentMonth.total >= currentMonth.target
                ? `Tercapai (${monthPct}%)`
                : `${monthPct}% tercapai`}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
            <div
              style={{ width: `${Math.min(100, monthPct)}%` }}
              className={`h-full rounded-full transition-all ${
                currentMonth.total >= currentMonth.target ? 'bg-[#1B4332]' : 'bg-[#D49A2A]'
              }`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] tnum">
            <div className="rounded-xl bg-[#EFF6FF] px-2.5 py-2">
              <p className="text-[#1E40AF] font-medium">Bagus</p>
              <p className="font-bold text-[#0F4C81] truncate">{maskRp(currentMonth.bagus)}</p>
            </div>
            <div className="rounded-xl bg-[#FDF2F8] px-2.5 py-2">
              <p className="text-[#9D174D] font-medium">Salsa</p>
              <p className="font-bold text-[#831843] truncate">{maskRp(currentMonth.salsa)}</p>
            </div>
            <div className="rounded-xl bg-[#F3F4F6] px-2.5 py-2">
              <p className="text-[#4B5563] font-medium">
                {currentMonth.surplus > 0 ? 'Kelebihan' : 'Kekurangan'}
              </p>
              <p
                className={`font-bold truncate ${
                  currentMonth.surplus > 0 ? 'text-[#0D6848]' : 'text-[#92400E]'
                }`}
              >
                {currentMonth.surplus > 0
                  ? maskRp(currentMonth.surplus, true)
                  : maskRp(monthShortfall)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Progres Target Tujuan (Sesuai Rumus B29 & B27 di Google Sheet) */}
      <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-[#111827]">Progres Target Tujuan</h2>
          <button
            type="button"
            onClick={onOpenRecap}
            className="text-[11px] font-bold text-[#1B4332] hover:underline"
          >
            Lihat 25 Bulan
          </button>
        </div>

        {/* Milestone 1: Target Tahun Depan (13 Bulan: Jan 2026 - Jan 2027) */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-bold text-[#111827]">Target Tahun Depan (13 Bln)</span>
            <span className="font-bold text-[#1B4332] tnum">{summary.nextYearProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
            <div
              style={{ width: `${Math.min(100, summary.nextYearProgressPct)}%` }}
              className="h-full rounded-full bg-[#1B4332]"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#4B5563] tnum">
            <span>Target: {maskRp(summary.nextYearTarget)}</span>
            <span className="font-semibold text-[#9F1D2C]">
              Kurang: {maskRp(summary.nextYearShortfall)}
            </span>
          </div>
        </div>

        {/* Milestone 2: Total Target Keseluruhan (25 Bulan: Jan 2026 - Jan 2028) */}
        <div className="space-y-1.5 pt-3 border-t border-[#F3F4F6]">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-bold text-[#111827]">Total Target Keseluruhan (25 Bln)</span>
            <span className="font-bold text-[#B47B1D] tnum">{summary.allProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
            <div
              style={{ width: `${Math.min(100, summary.allProgressPct)}%` }}
              className="h-full rounded-full bg-[#D49A2A]"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#4B5563] tnum">
            <span>Target: {maskRp(summary.totalTargetAll)}</span>
            <span className="font-semibold text-[#9F1D2C]">
              Kurang: {maskRp(summary.totalShortfallAll)}
            </span>
          </div>
        </div>
      </section>

      {/* Rekap Kontribusi Keseluruhan Bagus & Salsa */}
      <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-[#111827]">Rekap Kontribusi Keseluruhan</h2>
          <span className="text-[11px] font-medium text-[#4B5563] tnum">
            {summary.activeMonthsCount} bulan terisi
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F4C81]">Bagus</span>
              <span className="text-[11px] font-bold text-[#1E40AF] tnum">
                {summary.bagusSharePct}%
              </span>
            </div>
            <p className="text-base font-bold text-[#0B1220] tnum">
              {maskRp(summary.totalBagus)}
            </p>
            <p className="text-[10px] text-[#1E40AF]">Total bersih di kolom D</p>
          </div>

          <div className="rounded-2xl border border-[#FCE7F3] bg-[#FDF2F8] p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#9D174D]">Salsa</span>
              <span className="text-[11px] font-bold text-[#9D174D] tnum">
                {summary.salsaSharePct}%
              </span>
            </div>
            <p className="text-base font-bold text-[#0B1220] tnum">
              {maskRp(summary.totalSalsa)}
            </p>
            <p className="text-[10px] text-[#9D174D]">Total bersih di kolom C</p>
          </div>
        </div>

        {/* Bar rasio kontribusi */}
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
          <div style={{ width: `${summary.bagusSharePct}%` }} className="bg-[#0F4C81]" />
          <div style={{ width: `${summary.salsaSharePct}%` }} className="bg-[#9D174D]" />
        </div>
      </section>

      {/* Transferan Terbaru dari Tab Riwayat */}
      <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-[#111827]">
            Transferan Terbaru ({state.transfers.length})
          </h2>
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-[11px] font-bold text-[#1B4332] hover:underline"
          >
            Semua Riwayat
          </button>
        </div>

        {state.transfers.length === 0 ? (
          <p className="text-xs text-[#4B5563] leading-relaxed">
            Belum ada catatan transferan rinci baru dari aplikasi. Saldo historis Anda berdua sudah terbaca di Rekap 25 Bulan, dan setiap transferan baru yang diinput akan muncul di sini.
          </p>
        ) : (
          <div className="divide-y divide-[#F3F4F6]">
            {state.transfers.slice(0, 4).map((tr) => (
              <div key={tr.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        tr.member === 'Bagus'
                          ? 'bg-[#EFF6FF] text-[#0F4C81]'
                          : 'bg-[#FDF2F8] text-[#9D174D]'
                      }`}
                    >
                      {tr.member}
                    </span>
                    <p className="text-xs font-bold text-[#111827] truncate">
                      {tr.note || tr.method}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#4B5563]">
                    {tr.date} • {tr.periodLabel}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-bold tnum ${
                    tr.kind === 'deposit' ? 'text-[#0D6848]' : 'text-[#9F1D2C]'
                  }`}
                >
                  {maskRp(tr.kind === 'deposit' ? tr.amount : -tr.amount, true)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
