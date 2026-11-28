import React, { useEffect, useState } from 'react';
import { IconClose } from './Icons';
import { formatNumberInput, formatRupiah, parseDigitsToNumber } from '../lib/format';
import {
  TRANSFER_METHODS,
  type UpdateTransferInput
} from '../lib/savingsEngine';
import type { MonthlyPlanRow, SaverMember, TransferEntry, TransferKind } from '../lib/types';

interface EditTransferModalProps {
  transfer: TransferEntry | null;
  months: MonthlyPlanRow[];
  isBusy: boolean;
  onClose: () => void;
  onSave: (input: UpdateTransferInput) => Promise<void>;
}

export function EditTransferModal({
  transfer,
  months,
  isBusy,
  onClose,
  onSave
}: EditTransferModalProps): React.ReactElement | null {
  const [member, setMember] = useState<SaverMember>('Bagus');
  const [kind, setKind] = useState<TransferKind>('deposit');
  const [amountRaw, setAmountRaw] = useState('');
  const [rowIndex, setRowIndex] = useState<number>(2);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [method, setMethod] = useState(TRANSFER_METHODS[0]);
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!transfer) return;
    setMember(transfer.member);
    setKind(transfer.kind);
    setAmountRaw(formatNumberInput(transfer.amount));
    setRowIndex(transfer.rowIndex);
    setDate(transfer.date);
    setTime(transfer.time);
    setMethod(transfer.method || TRANSFER_METHODS[0]);
    setNote(transfer.note);
    setErrorMsg(null);
  }, [transfer]);

  useEffect(() => {
    if (!transfer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [transfer, onClose]);

  if (!transfer) return null;

  const numericAmount = parseDigitsToNumber(amountRaw);
  const methods = TRANSFER_METHODS.includes(method) ? TRANSFER_METHODS : [method, ...TRANSFER_METHODS];
  const selectedMonth = months.find((m) => m.rowIndex === rowIndex);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (numericAmount <= 0) {
      setErrorMsg('Nominal transferan harus lebih dari Rp 0.');
      return;
    }

    try {
      await onSave({
        id: transfer.id,
        date,
        time,
        rowIndex,
        member,
        kind,
        amount: numericAmount,
        method,
        note
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui transferan.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#111827]/60 p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-trf-title"
    >
      <div className="w-full md:max-w-[430px] max-h-[92dvh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-white p-5 border border-[#E5E7EB] shadow-xl space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
          <h2 id="edit-trf-title" className="text-base font-bold text-[#111827]">
            Edit Catatan Transferan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form edit transferan"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6]"
          >
            <IconClose />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {errorMsg && (
            <p role="alert" className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-2.5 text-xs font-semibold text-[#9F1D2C]">
              {errorMsg}
            </p>
          )}

          {/* Pengirim: Bagus / Salsa */}
          <div>
            <span className="block text-xs font-bold text-[#111827] mb-1">Pengirim</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pilih pengirim">
              {(['Bagus', 'Salsa'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMember(m)}
                  aria-pressed={member === m}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                    member === m
                      ? m === 'Bagus'
                        ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                        : 'border-[#9D174D] bg-[#9D174D] text-white'
                      : 'border-[#D1D5DB] bg-white text-[#374151]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Jenis: Setor / Penarikan */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF9F6] p-1 border border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setKind('deposit')}
              className={`min-h-[42px] rounded-lg text-xs font-bold ${
                kind === 'deposit'
                  ? 'bg-[#1B4332] text-white'
                  : 'bg-white text-[#1B4332]'
              }`}
            >
              Setor Tabungan (+)
            </button>
            <button
              type="button"
              onClick={() => setKind('withdraw')}
              className={`min-h-[42px] rounded-lg text-xs font-bold ${
                kind === 'withdraw'
                  ? 'bg-[#9F1D2C] text-white'
                  : 'bg-white text-[#9F1D2C]'
              }`}
            >
              Penarikan / Koreksi (-)
            </button>
          </div>

          <div>
            <label htmlFor="edit-trf-amount" className="block text-xs font-bold text-[#111827] mb-1">
              Nominal (Rp)
            </label>
            <div className="flex items-center rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3">
              <span
                className={`shrink-0 pr-2 text-base font-bold ${
                  kind === 'deposit' ? 'text-[#1B4332]' : 'text-[#9F1D2C]'
                }`}
              >
                {kind === 'deposit' ? '+ Rp' : '- Rp'}
              </span>
              <input
                id="edit-trf-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => {
                  const n = parseDigitsToNumber(e.target.value);
                  setAmountRaw(n > 0 ? formatNumberInput(n) : '');
                }}
                className={`w-full min-h-[46px] bg-transparent py-2 text-xl font-bold tnum focus:outline-none ${
                  kind === 'deposit' ? 'text-[#1B4332]' : 'text-[#9F1D2C]'
                }`}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-trf-month" className="block text-xs font-bold text-[#111827] mb-1">
              Masuk ke Periode Bulan (Tab bismillah)
            </label>
            <select
              id="edit-trf-month"
              value={rowIndex}
              onChange={(e) => setRowIndex(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-xs font-bold text-[#111827]"
            >
              {months.map((m) => (
                <option key={m.rowIndex} value={m.rowIndex}>
                  {m.monthLabel} (Saat ini: {formatRupiah(m.total)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="edit-trf-date" className="block text-xs font-bold text-[#111827] mb-1">
                Tanggal Transfer
              </label>
              <input
                id="edit-trf-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827] tnum"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-trf-time" className="block text-xs font-bold text-[#111827] mb-1">
                Jam
              </label>
              <input
                id="edit-trf-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-semibold text-[#111827] tnum"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-trf-method" className="block text-xs font-bold text-[#111827] mb-1">
              Metode / Bank
            </label>
            <select
              id="edit-trf-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111827]"
            >
              {methods.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="edit-trf-note" className="block text-xs font-bold text-[#111827] mb-1">
              Catatan
            </label>
            <input
              id="edit-trf-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Setoran gaji bulan ini"
              className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 py-2 text-sm text-[#111827]"
            />
          </div>

          {selectedMonth && (
            <p className="rounded-xl bg-[#F3F4F6] p-2.5 text-[11px] text-[#374151]">
              Perubahan akan otomatis mengoreksi kolom <strong>Tabungan {member}</strong> pada bulan{' '}
              <strong>{selectedMonth.monthLabel}</strong> di Google Sheet.
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#111827]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="flex-1 min-h-[46px] rounded-xl bg-[#1B4332] px-4 text-sm font-bold text-white hover:bg-[#143326] disabled:bg-[#CBD5E1] disabled:text-[#4B5563]"
            >
              {isBusy ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
