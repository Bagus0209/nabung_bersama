import React, { useEffect, useRef, useState } from 'react';
import { IconCamera } from '../components/Icons';
import {
  formatNumberInput,
  formatRupiah,
  getNowTime,
  getTodayIso,
  parseDigitsToNumber
} from '../lib/format';
import { compressReceiptImage, type CompressedReceipt } from '../lib/imageCompressor';
import {
  computeSavingsSummary,
  findRowIndexForDate,
  getMonthByRowIndex,
  TRANSFER_METHODS,
  type NewTransferInput
} from '../lib/savingsEngine';
import type { SaverMember, SavingsState, TransferKind } from '../lib/types';

interface RecordTransferViewProps {
  state: SavingsState;
  defaultMember: SaverMember;
  preselectedRowIndex?: number;
  isBusy: boolean;
  onSaveTransfer: (input: NewTransferInput, receiptBase64?: string) => Promise<void>;
  onPreviewReceipt: (url: string, caption: string) => void;
}

const QUICK_AMOUNTS = [
  { label: '+500rb', value: 500_000 },
  { label: '+1jt', value: 1_000_000 },
  { label: '+1,5jt', value: 1_500_000 },
  { label: '+2jt', value: 2_000_000 }
];

export function RecordTransferView({
  state,
  defaultMember,
  preselectedRowIndex,
  isBusy,
  onSaveTransfer,
  onPreviewReceipt
}: RecordTransferViewProps): React.ReactElement {
  const [member, setMember] = useState<SaverMember>(defaultMember);
  const [kind, setKind] = useState<TransferKind>('deposit');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [time, setTime] = useState(getNowTime());
  const [rowIndex, setRowIndex] = useState<number>(
    () => preselectedRowIndex ?? findRowIndexForDate(state.months, getTodayIso())
  );
  const [method, setMethod] = useState(TRANSFER_METHODS[0]);
  const [note, setNote] = useState('');

  const [receipt, setReceipt] = useState<CompressedReceipt | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMember(defaultMember);
  }, [defaultMember]);

  useEffect(() => {
    if (preselectedRowIndex) {
      setRowIndex(preselectedRowIndex);
    }
  }, [preselectedRowIndex]);

  const handleDateChange = (nextIso: string) => {
    setDate(nextIso);
    if (nextIso.length >= 7) {
      setRowIndex(findRowIndexForDate(state.months, nextIso));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      setReceipt(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar bukti.');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const numericAmount = parseDigitsToNumber(amountRaw);
  const delta = kind === 'deposit' ? numericAmount : -numericAmount;
  const selectedMonth = getMonthByRowIndex(state.months, rowIndex) || state.months[0];
  const summary = computeSavingsSummary(state);

  const projectedMonthTotal = (selectedMonth?.total ?? 0) + delta;
  const projectedTotalAll = summary.totalCollected + delta;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (numericAmount <= 0) {
      setErrorMsg('Masukkan nominal transferan lebih dari Rp 0.');
      return;
    }

    try {
      await onSaveTransfer(
        {
          date,
          time,
          rowIndex,
          member,
          kind,
          amount: numericAmount,
          method,
          note,
          receiptPreviewDataUrl: receipt?.dataUrl,
          receiptFileName: receipt?.fileName
        },
        receipt?.dataUrl
      );
      setAmountRaw('');
      setNote('');
      setReceipt(null);
      setTime(getNowTime());
      setSuccessMsg(
        `Transferan ${member} (${formatRupiah(delta, true)}) untuk ${selectedMonth?.monthLabel} berhasil dicatat!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transferan.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-base font-bold text-[#111827]">Input Transferan Tabungan</h2>

      {/* Pilih Pengirim: Bagus / Salsa */}
      <div className="rounded-2xl bg-white p-3.5 border border-[#E5E7EB] space-y-2">
        <span className="block text-xs font-bold text-[#111827]">Siapa yang Transfer?</span>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pilih pengirim transferan">
          {(['Bagus', 'Salsa'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMember(m);
                setSuccessMsg(null);
              }}
              aria-pressed={member === m}
              className={`min-h-[46px] rounded-xl border text-sm font-bold transition-colors ${
                member === m
                  ? m === 'Bagus'
                    ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                    : 'border-[#9D174D] bg-[#9D174D] text-white'
                  : 'border-[#D1D5DB] bg-[#FAF9F6] text-[#374151]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Jenis Setor / Penarikan */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setKind('deposit')}
            aria-pressed={kind === 'deposit'}
            className={`min-h-[40px] rounded-lg border text-xs font-bold ${
              kind === 'deposit'
                ? 'border-[#1B4332] bg-[#1B4332] text-white'
                : 'border-[#D1D5DB] bg-white text-[#1B4332]'
            }`}
          >
            Setor Tabungan (+)
          </button>
          <button
            type="button"
            onClick={() => setKind('withdraw')}
            aria-pressed={kind === 'withdraw'}
            className={`min-h-[40px] rounded-lg border text-xs font-bold ${
              kind === 'withdraw'
                ? 'border-[#9F1D2C] bg-[#9F1D2C] text-white'
                : 'border-[#D1D5DB] bg-white text-[#9F1D2C]'
            }`}
          >
            Penarikan / Koreksi (-)
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs font-semibold text-[#9F1D2C]">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-xs font-semibold text-[#0D6848]">
          {successMsg}
        </div>
      )}

      {/* Nominal & Preset Cepat */}
      <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-3">
        <div>
          <label htmlFor="tmd-amount" className="block text-xs font-bold text-[#4B5563] mb-1">
            Nominal {kind === 'deposit' ? 'Transferan Masuk' : 'Penarikan / Pengurangan'}
          </label>
          <div className="flex items-center rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3.5">
            <span
              className={`shrink-0 pr-2 text-lg font-bold ${
                kind === 'deposit' ? 'text-[#1B4332]' : 'text-[#9F1D2C]'
              }`}
            >
              {kind === 'deposit' ? '+ Rp' : '- Rp'}
            </span>
            <input
              id="tmd-amount"
              type="text"
              inputMode="numeric"
              value={amountRaw}
              onChange={(e) => {
                const n = parseDigitsToNumber(e.target.value);
                setAmountRaw(n > 0 ? formatNumberInput(n) : '');
              }}
              placeholder="0"
              className={`w-full min-h-[48px] bg-transparent py-2 text-2xl font-bold tnum focus:outline-none ${
                kind === 'deposit' ? 'text-[#1B4332]' : 'text-[#9F1D2C]'
              }`}
              required
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {QUICK_AMOUNTS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setAmountRaw(formatNumberInput(numericAmount + p.value))}
                className="min-h-[38px] rounded-lg border border-[#D1D5DB] bg-[#FAF9F6] text-[11px] font-bold text-[#111827] hover:bg-[#ECFDF5] hover:border-[#1B4332] tnum"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#F3F4F6]">
          <div>
            <label htmlFor="tmd-date" className="block text-xs font-bold text-[#111827] mb-1">
              Tanggal Transfer
            </label>
            <input
              id="tmd-date"
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827] tnum"
              required
            />
          </div>
          <div>
            <label htmlFor="tmd-time" className="block text-xs font-bold text-[#111827] mb-1">
              Jam
            </label>
            <input
              id="tmd-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827] tnum"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="tmd-month" className="block text-xs font-bold text-[#111827] mb-1">
            Catat ke Bulan (Baris di Tab bismillah)
          </label>
          <select
            id="tmd-month"
            value={rowIndex}
            onChange={(e) => setRowIndex(Number(e.target.value))}
            className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-xs font-bold text-[#111827]"
          >
            {state.months.map((m) => (
              <option key={m.rowIndex} value={m.rowIndex}>
                {m.monthLabel} (Terkumpul: {formatRupiah(m.total)} / {formatRupiah(m.target)})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="tmd-method" className="block text-xs font-bold text-[#111827] mb-1">
              Metode / Bank
            </label>
            <select
              id="tmd-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827]"
            >
              {TRANSFER_METHODS.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tmd-note" className="block text-xs font-bold text-[#111827] mb-1">
              Catatan (Opsional)
            </label>
            <input
              id="tmd-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Gaji / bonus / cicilan"
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs text-[#111827]"
            />
          </div>
        </div>
      </section>

      {/* Bukti Transfer Foto (Opsional) */}
      <section className="rounded-2xl border-2 border-dashed border-[#1B4332]/50 bg-white p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#111827]">
            Bukti Transfer / Screenshot m-Banking {receipt ? '(Terlampir)' : '(Opsional)'}
          </span>
          {receipt && (
            <span className="text-[11px] font-semibold text-[#0D6848] tnum">
              {Math.max(1, Math.round(receipt.sizeBytes / 1024))} KB
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          id="tmd-receipt-upload"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="sr-only"
        />

        {isCompressing ? (
          <p className="rounded-xl bg-[#FAF9F6] p-3 text-xs text-[#4B5563]">
            Mengompresi gambar bukti transfer...
          </p>
        ) : !receipt ? (
          <label
            htmlFor="tmd-receipt-upload"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] px-3 py-2 text-xs font-bold text-[#1B4332] hover:bg-[#ECFDF5]"
          >
            <IconCamera className="w-4 h-4" />
            <span>Unggah Screenshot / Foto Bukti Transfer</span>
          </label>
        ) : (
          <div className="flex items-center gap-3 rounded-xl bg-[#FAF9F6] border border-[#D1D5DB] p-2.5">
            <button
              type="button"
              onClick={() => onPreviewReceipt(receipt.dataUrl, receipt.fileName)}
              className="shrink-0 overflow-hidden rounded-lg border border-[#D1D5DB] bg-white"
              aria-label="Perbesar foto bukti transfer"
            >
              <img
                src={receipt.dataUrl}
                alt="Pratinjau bukti transfer"
                width={52}
                height={52}
                className="h-13 w-13 object-cover"
              />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[#111827]">{receipt.fileName}</p>
              <p className="text-[11px] text-[#4B5563]">Akan tersimpan di Google Drive bersama</p>
            </div>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="min-h-[36px] rounded-lg bg-[#FEF2F2] px-2.5 text-[11px] font-bold text-[#9F1D2C]"
            >
              Hapus
            </button>
          </div>
        )}
      </section>

      {/* Pratinjau Dampak ke Target Bulanan & Keseluruhan */}
      {selectedMonth && (
        <section className="rounded-2xl bg-white p-4 border-2 border-[#1B4332] space-y-1.5 text-xs tnum">
          <p className="font-bold text-[#1B4332]">
            Pratinjau Dampak di Google Sheet ({selectedMonth.monthLabel})
          </p>
          <div className="flex items-center justify-between text-[#4B5563]">
            <span>Total Bulan {selectedMonth.monthLabel}</span>
            <span className="font-bold text-[#111827]">
              {formatRupiah(selectedMonth.total)} {'->'} {formatRupiah(projectedMonthTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[#4B5563]">
            <span>Status Target ({formatRupiah(selectedMonth.target)})</span>
            <span
              className={`font-bold ${
                projectedMonthTotal >= selectedMonth.target ? 'text-[#0D6848]' : 'text-[#92400E]'
              }`}
            >
              {projectedMonthTotal >= selectedMonth.target
                ? `Tercapai (+${formatRupiah(projectedMonthTotal - selectedMonth.target)})`
                : `Kurang ${formatRupiah(selectedMonth.target - projectedMonthTotal)}`}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#ECFDF5] px-3 py-2 font-bold text-[#1B4332] mt-1">
            <span>Total Terkumpul Baru</span>
            <span className="text-sm">{formatRupiah(projectedTotalAll)}</span>
          </div>
        </section>
      )}

      <button
        type="submit"
        disabled={isBusy || isCompressing}
        className="w-full min-h-[50px] rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-bold text-white hover:bg-[#143326] disabled:bg-[#CBD5E1] disabled:text-[#4B5563]"
      >
        {isBusy
          ? 'Menyimpan ke Google Sheet...'
          : kind === 'deposit'
            ? `Catat Transferan ${member}`
            : `Catat Penarikan / Koreksi ${member}`}
      </button>
    </form>
  );
}
