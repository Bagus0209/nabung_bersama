import React, { useEffect, useState } from 'react';
import { IconClose, IconEdit, IconGold } from '../components/Icons';
import {
  formatGrams,
  formatNumberInput,
  formatRupiah,
  getTodayIso,
  parseDigitsToNumber
} from '../lib/format';
import {
  buildWhatsappSummaryText,
  exportRecapCsv,
  exportRecapPdf
} from '../lib/reportExporter';
import {
  computeSavingsSummary,
  type GoldInput,
  type UpdateMonthRowInput
} from '../lib/savingsEngine';
import type { GoldConversion, MonthlyPlanRow, SavingsState } from '../lib/types';

interface RecapViewProps {
  state: SavingsState;
  isBusy: boolean;
  onUpdateMonthRow: (input: UpdateMonthRowInput) => Promise<void>;
  onAddGold: (input: GoldInput) => Promise<void>;
  onUpdateGold: (rowIndex: number, input: GoldInput) => Promise<void>;
  onDeleteGold: (rowIndex: number) => Promise<void>;
}

export function RecapView({
  state,
  isBusy,
  onUpdateMonthRow,
  onAddGold,
  onUpdateGold,
  onDeleteGold
}: RecapViewProps): React.ReactElement {
  const [subTab, setSubTab] = useState<'months' | 'gold'>('months');
  const [yearFilter, setYearFilter] = useState<'all' | 2026 | 2027 | 2028>('all');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Modal Edit Baris Bulan
  const [editingMonth, setEditingMonth] = useState<MonthlyPlanRow | null>(null);
  const [editTargetRaw, setEditTargetRaw] = useState('');
  const [editSalsaRaw, setEditSalsaRaw] = useState('');
  const [editSalsaNeg, setEditSalsaNeg] = useState(false);
  const [editBagusRaw, setEditBagusRaw] = useState('');
  const [editBagusNeg, setEditBagusNeg] = useState(false);
  const [editMonthErr, setEditMonthErr] = useState<string | null>(null);

  // Form Tambah / Edit Konversi Emas
  const [showGoldForm, setShowGoldForm] = useState(false);
  const [editingGoldRow, setEditingGoldRow] = useState<number | null>(null);
  const [goldDate, setGoldDate] = useState(getTodayIso());
  const [goldGramsRaw, setGoldGramsRaw] = useState('');
  const [goldPriceRaw, setGoldPriceRaw] = useState('');
  const [goldBuybackRaw, setGoldBuybackRaw] = useState('');
  const [goldErr, setGoldErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingMonth(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const summary = computeSavingsSummary(state);

  const filteredMonths =
    yearFilter === 'all'
      ? state.months
      : state.months.filter((m) => m.year === yearFilter);

  const openEditMonth = (row: MonthlyPlanRow) => {
    setEditingMonth(row);
    setEditTargetRaw(row.target > 0 ? formatNumberInput(row.target) : '0');
    setEditSalsaNeg(row.salsa < 0);
    setEditSalsaRaw(row.salsa === 0 ? '0' : formatNumberInput(Math.abs(row.salsa)));
    setEditBagusNeg(row.bagus < 0);
    setEditBagusRaw(row.bagus === 0 ? '0' : formatNumberInput(Math.abs(row.bagus)));
    setEditMonthErr(null);
  };

  const handleSaveMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMonth) return;
    setEditMonthErr(null);

    const target = parseDigitsToNumber(editTargetRaw);
    const salsaAbs = parseDigitsToNumber(editSalsaRaw);
    const bagusAbs = parseDigitsToNumber(editBagusRaw);
    const salsa = editSalsaNeg ? -salsaAbs : salsaAbs;
    const bagus = editBagusNeg ? -bagusAbs : bagusAbs;

    try {
      await onUpdateMonthRow({
        rowIndex: editingMonth.rowIndex,
        target,
        salsa,
        bagus
      });
      setEditingMonth(null);
    } catch (err) {
      setEditMonthErr(err instanceof Error ? err.message : 'Gagal memperbarui bulan.');
    }
  };

  const openAddGold = () => {
    setEditingGoldRow(null);
    setGoldDate(getTodayIso());
    setGoldGramsRaw('');
    setGoldPriceRaw('');
    setGoldBuybackRaw('');
    setGoldErr(null);
    setShowGoldForm(true);
  };

  const openEditGold = (item: GoldConversion) => {
    setEditingGoldRow(item.rowIndex);
    setGoldDate(item.purchaseDate || getTodayIso());
    setGoldGramsRaw(String(item.grams));
    setGoldPriceRaw(formatNumberInput(item.goldPrice));
    setGoldBuybackRaw(item.buybackPrice > 0 ? formatNumberInput(item.buybackPrice) : '');
    setGoldErr(null);
    setShowGoldForm(true);
  };

  const handleSaveGold = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoldErr(null);
    const grams = Number(goldGramsRaw.replace(',', '.'));
    const goldPrice = parseDigitsToNumber(goldPriceRaw);
    const buybackPrice = parseDigitsToNumber(goldBuybackRaw);

    if (!Number.isFinite(grams) || grams <= 0) {
      setGoldErr('Masukkan jumlah gram emas yang valid (contoh: 1 atau 2.5).');
      return;
    }
    if (goldPrice <= 0) {
      setGoldErr('Masukkan harga pembelian emas (Rp).');
      return;
    }

    try {
      if (editingGoldRow !== null) {
        await onUpdateGold(editingGoldRow, {
          purchaseDate: goldDate,
          grams,
          goldPrice,
          buybackPrice
        });
      } else {
        await onAddGold({
          purchaseDate: goldDate,
          grams,
          goldPrice,
          buybackPrice
        });
      }
      setShowGoldForm(false);
      setEditingGoldRow(null);
    } catch (err) {
      setGoldErr(err instanceof Error ? err.message : 'Gagal menyimpan data emas.');
    }
  };

  const handleShareWhatsapp = async () => {
    const text = buildWhatsappSummaryText(state);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Rekap Tabungan Masa Depan',
          text
        });
        return;
      } catch {
        // Fallback salin teks
      }
    }
    await navigator.clipboard.writeText(text);
    setShareFeedback('Ringkasan rekap berhasil disalin. Siap ditempel ke WhatsApp!');
    window.setTimeout(() => setShareFeedback(null), 3500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#111827]">Rekap Keseluruhan & Emas</h2>
      </div>

      {/* Ringkasan Eksekutif */}
      <section className="rounded-2xl bg-[#1B4332] text-white p-4 space-y-2 tnum">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-[#B7E4C7]">Total Terkumpul (25 Bln)</span>
          <span className="text-lg font-bold">{formatRupiah(summary.totalCollected)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15 text-[11px]">
          <div>
            <span className="text-[#D8F3DC]">Target Thn Depan: </span>
            <strong>{formatRupiah(summary.nextYearTarget)}</strong>
            <p className="text-[#FDE68A]">Kurang {formatRupiah(summary.nextYearShortfall)}</p>
          </div>
          <div>
            <span className="text-[#D8F3DC]">Total Target: </span>
            <strong>{formatRupiah(summary.totalTargetAll)}</strong>
            <p className="text-[#FDE68A]">Kurang {formatRupiah(summary.totalShortfallAll)}</p>
          </div>
        </div>
      </section>

      {/* Switch Sub-Tab: Rekap Bulanan vs Konversi Emas */}
      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 border border-[#E5E7EB]"
        role="tablist"
        aria-label="Pilih tampilan rekap"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'months'}
          onClick={() => setSubTab('months')}
          className={`min-h-[42px] rounded-lg text-xs font-bold ${
            subTab === 'months' ? 'bg-[#1B4332] text-white' : 'text-[#4B5563]'
          }`}
        >
          Rekap 25 Bulan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'gold'}
          onClick={() => setSubTab('gold')}
          className={`min-h-[42px] rounded-lg text-xs font-bold ${
            subTab === 'gold' ? 'bg-[#B47B1D] text-white' : 'text-[#4B5563]'
          }`}
        >
          Konversi Emas ({formatGrams(summary.totalGoldGrams)})
        </button>
      </div>

      {subTab === 'months' ? (
        <div className="space-y-3">
          {/* Filter Tahun */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { key: 'all', label: 'Semua (25 Bln)' },
                { key: 2026, label: '2026' },
                { key: 2027, label: '2027' },
                { key: 2028, label: '2028' }
              ] as const
            ).map((yr) => (
              <button
                key={String(yr.key)}
                type="button"
                onClick={() => setYearFilter(yr.key)}
                className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold ${
                  yearFilter === yr.key
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white border border-[#E5E7EB] text-[#4B5563]'
                }`}
              >
                {yr.label}
              </button>
            ))}
          </div>

          {/* Kartu 25 Bulan */}
          <div className="space-y-2">
            {filteredMonths.map((row) => {
              const met = row.target > 0 && row.total >= row.target;
              const hasActivity = row.bagus !== 0 || row.salsa !== 0;
              return (
                <div
                  key={row.rowIndex}
                  className="rounded-2xl bg-white p-3.5 border border-[#E5E7EB] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-bold text-[#111827]">{row.monthLabel}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                          met
                            ? 'bg-[#ECFDF5] text-[#0D6848] border-[#A7F3D0]'
                            : hasActivity
                              ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                              : 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                        }`}
                      >
                        {met
                          ? row.surplus > 0
                            ? `Lebih ${formatRupiah(row.surplus)}`
                            : 'Target Tercapai'
                          : hasActivity
                            ? 'Berjalan'
                            : 'Belum Terisi'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditMonth(row)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-[11px] font-bold text-[#1B4332] hover:bg-[#ECFDF5]"
                    >
                      <IconEdit className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] tnum">
                    <div className="rounded-xl bg-[#EFF6FF] px-2.5 py-1.5">
                      <span className="block text-[#1E40AF]">Bagus</span>
                      <strong className="text-[#0F4C81]">{formatRupiah(row.bagus)}</strong>
                    </div>
                    <div className="rounded-xl bg-[#FDF2F8] px-2.5 py-1.5">
                      <span className="block text-[#9D174D]">Salsa</span>
                      <strong className={row.salsa < 0 ? 'text-[#9F1D2C]' : 'text-[#831843]'}>
                        {formatRupiah(row.salsa)}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] px-2.5 py-1.5">
                      <span className="block text-[#4B5563]">Total / Target</span>
                      <strong className={row.total < 0 ? 'text-[#9F1D2C]' : 'text-[#111827]'}>
                        {formatRupiah(row.total)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Ringkasan Konversi Emas */}
          <section className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-2 tnum">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                <IconGold className="w-4 h-4" />
                <span>Portofolio Emas & Rekening</span>
              </div>
              <button
                type="button"
                onClick={openAddGold}
                className="min-h-[36px] rounded-xl bg-[#B47B1D] px-3 text-[11px] font-bold text-white"
              >
                + Beli Emas
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="rounded-xl bg-white/80 p-2.5 border border-[#FDE68A]">
                <p className="text-[11px] text-[#78350F]">Total Emas</p>
                <p className="text-base font-bold text-[#111827]">
                  {formatGrams(summary.totalGoldGrams)}
                </p>
                <p className="text-[10px] text-[#78350F]">
                  Modal: {formatRupiah(summary.totalGoldCost)}
                </p>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 border border-[#FDE68A]">
                <p className="text-[11px] text-[#78350F]">Sisa di Rekening</p>
                <p className="text-base font-bold text-[#1B4332]">
                  {formatRupiah(summary.cashInAccount)}
                </p>
                <p className="text-[10px] text-[#78350F]">Terkumpul - Harga Emas</p>
              </div>
            </div>
          </section>

          {showGoldForm && (
            <form
              onSubmit={handleSaveGold}
              className="rounded-2xl bg-white p-4 border-2 border-[#B47B1D] space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#111827]">
                  {editingGoldRow ? 'Edit Catatan Pembelian Emas' : 'Tambah Konversi Emas Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGoldForm(false)}
                  className="text-xs font-bold text-[#4B5563]"
                >
                  Tutup
                </button>
              </div>
              {goldErr && (
                <p role="alert" className="rounded-lg bg-[#FEF2F2] p-2 text-xs font-semibold text-[#9F1D2C]">
                  {goldErr}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="gold-date" className="block text-[11px] font-bold text-[#111827] mb-1">
                    Tanggal Beli
                  </label>
                  <input
                    id="gold-date"
                    type="date"
                    value={goldDate}
                    onChange={(e) => setGoldDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs tnum"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="gold-grams" className="block text-[11px] font-bold text-[#111827] mb-1">
                    Berat (Gram)
                  </label>
                  <input
                    id="gold-grams"
                    type="text"
                    inputMode="decimal"
                    value={goldGramsRaw}
                    onChange={(e) => setGoldGramsRaw(e.target.value)}
                    placeholder="Contoh: 2"
                    className="w-full min-h-[42px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-bold tnum"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="gold-price" className="block text-[11px] font-bold text-[#111827] mb-1">
                    Harga Emas (Rp)
                  </label>
                  <input
                    id="gold-price"
                    type="text"
                    inputMode="numeric"
                    value={goldPriceRaw}
                    onChange={(e) => {
                      const n = parseDigitsToNumber(e.target.value);
                      setGoldPriceRaw(n > 0 ? formatNumberInput(n) : '');
                    }}
                    placeholder="6.571.000"
                    className="w-full min-h-[42px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-bold tnum"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="gold-buyback" className="block text-[11px] font-bold text-[#111827] mb-1">
                    Harga Buyback (Rp)
                  </label>
                  <input
                    id="gold-buyback"
                    type="text"
                    inputMode="numeric"
                    value={goldBuybackRaw}
                    onChange={(e) => {
                      const n = parseDigitsToNumber(e.target.value);
                      setGoldBuybackRaw(n > 0 ? formatNumberInput(n) : '');
                    }}
                    placeholder="2.897.000"
                    className="w-full min-h-[42px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-2.5 text-xs font-bold tnum"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[44px] rounded-xl bg-[#B47B1D] text-xs font-bold text-white disabled:opacity-60"
              >
                {isBusy ? 'Menyimpan...' : 'Simpan ke Kolom Emas Google Sheet'}
              </button>
            </form>
          )}

          {state.goldConversions.length === 0 ? (
            <p className="rounded-2xl bg-white p-4 border border-[#E5E7EB] text-xs text-[#4B5563] text-center">
              Belum ada catatan konversi emas.
            </p>
          ) : (
            <div className="space-y-2">
              {state.goldConversions.map((g) => (
                <div
                  key={g.rowIndex}
                  className="rounded-2xl bg-white p-3.5 border border-[#E5E7EB] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827] tnum">
                      #{g.no} • {formatGrams(g.grams)} ({formatRupiah(g.goldPrice)})
                    </p>
                    <p className="text-[11px] text-[#4B5563] tnum">
                      Tanggal: {g.purchaseDate || '-'}
                      {g.buybackPrice > 0 ? ` • Buyback ${formatRupiah(g.buybackPrice)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditGold(g)}
                      className="min-h-[36px] rounded-lg border border-[#D1D5DB] px-2.5 text-[11px] font-bold text-[#1B4332]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeleteGold(g.rowIndex)}
                      className="min-h-[36px] rounded-lg bg-[#FEF2F2] px-2.5 text-[11px] font-bold text-[#9F1D2C]"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Ekspor & Bagikan */}
      <section className="rounded-2xl bg-white p-4 border border-[#E5E7EB] space-y-2.5">
        <h3 className="text-xs font-bold text-[#111827]">Ekspor & Bagikan Rekap</h3>
        {shareFeedback && (
          <p role="status" className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5 text-xs font-semibold text-[#0D6848]">
            {shareFeedback}
          </p>
        )}
        <button
          type="button"
          onClick={() => void exportRecapPdf(state)}
          className="w-full min-h-[46px] rounded-xl bg-[#1B4332] px-4 text-xs font-bold text-white hover:bg-[#143326]"
        >
          Unduh Rekap Keseluruhan (PDF)
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => exportRecapCsv(state)}
            className="min-h-[42px] rounded-xl border border-[#111827] bg-white px-3 text-xs font-bold text-[#111827]"
          >
            Ekspor CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => void handleShareWhatsapp()}
            className="min-h-[42px] rounded-xl border border-[#1B4332] bg-[#ECFDF5] px-3 text-xs font-bold text-[#1B4332]"
          >
            Salin ke WhatsApp
          </button>
        </div>
      </section>

      {/* Modal Edit Angka Bulan Langsung (Tab bismillah) */}
      {editingMonth && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#111827]/60 p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-month-title"
        >
          <div className="w-full md:max-w-[430px] rounded-t-2xl md:rounded-2xl bg-white p-5 border border-[#E5E7EB] shadow-xl space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB]">
              <h3 id="edit-month-title" className="text-base font-bold text-[#111827]">
                Edit Bulan {editingMonth.monthLabel}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMonth(null)}
                aria-label="Tutup form edit bulan"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB]"
              >
                <IconClose />
              </button>
            </div>

            <form onSubmit={handleSaveMonth} className="space-y-3">
              {editMonthErr && (
                <p role="alert" className="rounded-xl bg-[#FEF2F2] p-2.5 text-xs font-semibold text-[#9F1D2C]">
                  {editMonthErr}
                </p>
              )}

              <div>
                <label htmlFor="em-target" className="block text-xs font-bold text-[#111827] mb-1">
                  Target Bulanan (Kolom B)
                </label>
                <input
                  id="em-target"
                  type="text"
                  inputMode="numeric"
                  value={editTargetRaw}
                  onChange={(e) => {
                    const n = parseDigitsToNumber(e.target.value);
                    setEditTargetRaw(n > 0 ? formatNumberInput(n) : e.target.value === '0' ? '0' : '');
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-sm font-bold tnum"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="em-bagus" className="text-xs font-bold text-[#0F4C81]">
                    Tabungan Bagus (Kolom D)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditBagusNeg((v) => !v)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                      editBagusNeg
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#9F1D2C]'
                        : 'border-[#D1D5DB] bg-[#FAF9F6] text-[#4B5563]'
                    }`}
                  >
                    {editBagusNeg ? 'Minus (-)' : 'Positif (+)'}
                  </button>
                </div>
                <input
                  id="em-bagus"
                  type="text"
                  inputMode="numeric"
                  value={editBagusRaw}
                  onChange={(e) => {
                    const n = parseDigitsToNumber(e.target.value);
                    setEditBagusRaw(n > 0 ? formatNumberInput(n) : e.target.value === '0' ? '0' : '');
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-sm font-bold tnum"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="em-salsa" className="text-xs font-bold text-[#9D174D]">
                    Tabungan Salsa (Kolom C)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditSalsaNeg((v) => !v)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                      editSalsaNeg
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#9F1D2C]'
                        : 'border-[#D1D5DB] bg-[#FAF9F6] text-[#4B5563]'
                    }`}
                  >
                    {editSalsaNeg ? 'Minus (-)' : 'Positif (+)'}
                  </button>
                </div>
                <input
                  id="em-salsa"
                  type="text"
                  inputMode="numeric"
                  value={editSalsaRaw}
                  onChange={(e) => {
                    const n = parseDigitsToNumber(e.target.value);
                    setEditSalsaRaw(n > 0 ? formatNumberInput(n) : e.target.value === '0' ? '0' : '');
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#D1D5DB] bg-[#FAF9F6] px-3 text-sm font-bold tnum"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingMonth(null)}
                  className="min-h-[46px] rounded-xl border border-[#D1D5DB] bg-white px-4 text-xs font-bold text-[#111827]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#1B4332] px-4 text-sm font-bold text-white disabled:bg-[#CBD5E1]"
                >
                  {isBusy ? 'Menyimpan...' : 'Simpan Angka Bulan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
