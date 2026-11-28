import React, { useState } from 'react';
import { IconEdit, IconSearch } from '../components/Icons';
import { formatRupiah, formatRupiahCompact } from '../lib/format';
import { filterTransfers } from '../lib/savingsEngine';
import type { MonthlyPlanRow, SaverMember, TransferEntry, TransferKind } from '../lib/types';

interface HistoryViewProps {
  months: MonthlyPlanRow[];
  transfers: TransferEntry[];
  isBusy: boolean;
  onEditTransfer: (entry: TransferEntry) => void;
  onDeleteTransfer: (id: string) => Promise<void>;
  onPreviewReceipt: (url: string, caption: string) => void;
  onGoToRecord: () => void;
  onGoToRecap: () => void;
}

export function HistoryView({
  months,
  transfers,
  isBusy,
  onEditTransfer,
  onDeleteTransfer,
  onPreviewReceipt,
  onGoToRecord,
  onGoToRecap
}: HistoryViewProps): React.ReactElement {
  const [query, setQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | SaverMember>('all');
  const [kindFilter, setKindFilter] = useState<'all' | TransferKind>('all');
  const [rowFilter, setRowFilter] = useState<number | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const result = filterTransfers(transfers, {
    query,
    member: memberFilter,
    kind: kindFilter,
    rowIndex: rowFilter
  });

  const hasFilter = Boolean(
    query.trim() || memberFilter !== 'all' || kindFilter !== 'all' || rowFilter !== 'all'
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#111827]">
          Riwayat Transferan ({result.items.length})
        </h2>
        {hasFilter && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setMemberFilter('all');
              setKindFilter('all');
              setRowFilter('all');
            }}
            className="text-xs font-bold text-[#9F1D2C] hover:underline"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Bar Pencarian & Filter */}
      <section className="rounded-2xl bg-white p-3.5 border border-[#E5E7EB] space-y-2.5">
        <div className="flex items-center rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] px-3">
          <IconSearch className="w-4 h-4 text-[#4B5563] shrink-0" />
          <input
            type="search"
            aria-label="Cari riwayat transferan"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, bank, nominal..."
            className="w-full min-h-[42px] bg-transparent pl-2 text-xs text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
          />
        </div>

        {/* Filter Pengirim */}
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Filter pengirim">
          {(
            [
              { key: 'all', label: 'Berdua' },
              { key: 'Bagus', label: 'Bagus' },
              { key: 'Salsa', label: 'Salsa' }
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setMemberFilter(opt.key)}
              aria-pressed={memberFilter === opt.key}
              className={`min-h-[38px] rounded-lg border text-xs font-bold ${
                memberFilter === opt.key
                  ? opt.key === 'Bagus'
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : opt.key === 'Salsa'
                      ? 'border-[#9D174D] bg-[#9D174D] text-white'
                      : 'border-[#1B4332] bg-[#1B4332] text-white'
                  : 'border-[#D1D5DB] bg-white text-[#4B5563]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter jenis transfer"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | TransferKind)}
            className="min-h-[40px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827]"
          >
            <option value="all">Semua Jenis</option>
            <option value="deposit">Setoran (+)</option>
            <option value="withdraw">Penarikan (-)</option>
          </select>

          <select
            aria-label="Filter periode bulan"
            value={rowFilter}
            onChange={(e) =>
              setRowFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="min-h-[40px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827]"
          >
            <option value="all">Semua Bulan</option>
            {months.map((m) => (
              <option key={m.rowIndex} value={m.rowIndex}>
                {m.monthLabel}
              </option>
            ))}
          </select>
        </div>

        {result.items.length > 0 && (
          <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] px-3 py-2 flex items-center justify-between text-[11px] font-bold tnum">
            <span className="text-[#0D6848]">
              Setor: {formatRupiahCompact(result.totalDeposit, true)}
            </span>
            <span className="text-[#9F1D2C]">
              Tarik: {formatRupiahCompact(-result.totalWithdraw)}
            </span>
            <span className="text-[#111827]">
              Bersih: {formatRupiahCompact(result.net, true)}
            </span>
          </div>
        )}
      </section>

      {/* Daftar Transferan */}
      {result.items.length === 0 ? (
        <div className="rounded-2xl bg-white p-5 border border-[#E5E7EB] text-center space-y-3">
          <p className="text-xs leading-relaxed text-[#4B5563]">
            {hasFilter
              ? 'Tidak ada catatan transferan yang cocok dengan filter Anda.'
              : 'Belum ada rincian transferan di tab Riwayat_Transfer. Angka tabungan lama (Jan-Nov 2026) dapat Anda lihat dan edit langsung di tab Rekap.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onGoToRecord}
              className="min-h-[42px] rounded-xl bg-[#1B4332] px-4 text-xs font-bold text-white"
            >
              + Input Transferan
            </button>
            <button
              type="button"
              onClick={onGoToRecap}
              className="min-h-[42px] rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#111827]"
            >
              Buka Rekap Bulanan
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {result.items.map((tr) => {
            const receiptSrc = tr.receiptPreviewDataUrl || tr.receiptUrl || '';
            const confirming = confirmDeleteId === tr.id;
            return (
              <article
                key={tr.id}
                className="rounded-2xl bg-white p-3.5 border border-[#E5E7EB] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          tr.member === 'Bagus'
                            ? 'bg-[#EFF6FF] text-[#0F4C81]'
                            : 'bg-[#FDF2F8] text-[#9D174D]'
                        }`}
                      >
                        {tr.member}
                      </span>
                      <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold text-[#374151]">
                        {tr.periodLabel}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#111827] truncate">
                      {tr.note || tr.method}
                    </p>
                    <p className="text-[11px] text-[#4B5563]">
                      {tr.date} {tr.time} • {tr.method}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 text-sm font-bold tnum ${
                      tr.kind === 'deposit' ? 'text-[#0D6848]' : 'text-[#9F1D2C]'
                    }`}
                  >
                    {tr.kind === 'deposit'
                      ? formatRupiah(tr.amount, true)
                      : formatRupiah(-tr.amount)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F3F4F6]">
                  {receiptSrc ? (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewReceipt(receiptSrc, `${tr.member} - ${tr.note || tr.periodLabel}`)
                      }
                      className="inline-flex min-h-[36px] items-center rounded-lg bg-[#ECFDF5] px-2.5 text-[11px] font-bold text-[#1B4332]"
                    >
                      Lihat Bukti Transfer
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#6B7280]">Tanpa foto bukti</span>
                  )}

                  <div className="flex items-center gap-1.5">
                    {!confirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onEditTransfer(tr)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-[11px] font-bold text-[#1B4332] hover:bg-[#ECFDF5]"
                        >
                          <IconEdit className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(tr.id)}
                          className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-[11px] font-semibold text-[#9F1D2C] hover:bg-[#FEF2F2]"
                        >
                          Hapus
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            await onDeleteTransfer(tr.id);
                            setConfirmDeleteId(null);
                          }}
                          className="inline-flex min-h-[36px] items-center rounded-lg bg-[#9F1D2C] px-2.5 text-[11px] font-bold text-white"
                        >
                          Ya, Hapus & Kurangi Rekap
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-[11px] font-bold text-[#111827]"
                        >
                          Batal
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
