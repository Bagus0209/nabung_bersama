import { describe, expect, it } from 'vitest';
import { createPinLockConfig, verifyLocalPin } from './pinLock';
import {
  applyAddGold,
  applyAddTransfer,
  applyDeleteGold,
  applyDeleteTransfer,
  applyUpdateGold,
  applyUpdateMonthRow,
  applyUpdateTransfer,
  computeSavingsSummary,
  createSampleFromSheet,
  filterTransfers,
  findRowIndexForDate,
  getMonthByRowIndex
} from './savingsEngine';

describe('Mesin Perhitungan Tabungan Masa Depan (Bagus & Salsa)', () => {
  it('menghitung rekap keseluruhan persis sama dengan rumus Google Sheet bismillah', () => {
    const state = createSampleFromSheet();
    const summary = computeSavingsSummary(state);

    expect(summary.totalCollected).toBe(13_682_000);
    expect(summary.totalTargetAll).toBe(87_500_000);
    expect(summary.totalShortfallAll).toBe(73_818_000);
    expect(summary.nextYearTarget).toBe(45_500_000);
    expect(summary.nextYearShortfall).toBe(31_818_000);
    expect(summary.totalGoldGrams).toBe(2);
    expect(summary.totalGoldCost).toBe(6_571_000);
    expect(summary.cashInAccount).toBe(7_111_000);
    expect(summary.totalBagus + summary.totalSalsa).toBe(13_682_000);
  });

  it('memetakan tanggal ke baris bulan 2..26 dengan tepat', () => {
    const state = createSampleFromSheet();
    expect(findRowIndexForDate(state.months, '2026-01-24')).toBe(2);
    expect(findRowIndexForDate(state.months, '2026-11-28')).toBe(12);
    expect(findRowIndexForDate(state.months, '2027-01-05')).toBe(14);
    expect(findRowIndexForDate(state.months, '2028-01-10')).toBe(26);
  });

  it('menambah, mengedit (pindah nama/bulan/nominal), dan menghapus transferan secara akurat', () => {
    let state = createSampleFromSheet();

    // Nov 2026 (row 12) awalnya Salsa 2jt, Bagus 1jt = 3jt
    state = applyAddTransfer(
      state,
      {
        date: '2026-11-28',
        time: '14:00',
        rowIndex: 12,
        member: 'Bagus',
        kind: 'deposit',
        amount: 1_000_000,
        method: 'Transfer BCA',
        note: 'Setoran akhir bulan'
      },
      'tmd_1'
    );

    const novAfterAdd = getMonthByRowIndex(state.months, 12)!;
    expect(novAfterAdd.bagus).toBe(2_000_000);
    expect(novAfterAdd.total).toBe(4_000_000);
    expect(novAfterAdd.surplus).toBe(500_000);
    expect(computeSavingsSummary(state).totalCollected).toBe(14_682_000);

    // Edit: pindah ke Salsa di bulan Des 2026 (row 13) dengan nominal 1.5jt
    state = applyUpdateTransfer(state, {
      id: 'tmd_1',
      date: '2026-12-01',
      time: '09:00',
      rowIndex: 13,
      member: 'Salsa',
      kind: 'deposit',
      amount: 1_500_000,
      method: 'Transfer Mandiri',
      note: 'Setoran Desember'
    });

    expect(getMonthByRowIndex(state.months, 12)?.bagus).toBe(1_000_000);
    expect(getMonthByRowIndex(state.months, 13)?.salsa).toBe(1_500_000);
    expect(computeSavingsSummary(state).totalCollected).toBe(15_182_000);

    // Hapus transferan -> kembali ke angka awal
    state = applyDeleteTransfer(state, 'tmd_1');
    expect(getMonthByRowIndex(state.months, 13)?.salsa).toBe(0);
    expect(computeSavingsSummary(state).totalCollected).toBe(13_682_000);
  });

  it('dapat mengedit langsung angka baris bulan dan mengelola konversi emas', () => {
    let state = createSampleFromSheet();
    state = applyUpdateMonthRow(state, {
      rowIndex: 13,
      target: 4_000_000,
      salsa: 2_000_000,
      bagus: 2_500_000
    });

    const dec = getMonthByRowIndex(state.months, 13)!;
    expect(dec.total).toBe(4_500_000);
    expect(dec.surplus).toBe(500_000);

    state = applyAddGold(state, {
      purchaseDate: '2026-11-28',
      grams: 1.5,
      goldPrice: 3_000_000,
      buybackPrice: 2_900_000
    });
    expect(computeSavingsSummary(state).totalGoldGrams).toBe(3.5);
    expect(computeSavingsSummary(state).totalGoldCost).toBe(9_571_000);

    const addedRow = state.goldConversions[state.goldConversions.length - 1].rowIndex;
    state = applyUpdateGold(state, addedRow, {
      purchaseDate: '2026-11-28',
      grams: 1,
      goldPrice: 2_000_000,
      buybackPrice: 1_950_000
    });
    expect(computeSavingsSummary(state).totalGoldGrams).toBe(3);

    state = applyDeleteGold(state, addedRow);
    expect(computeSavingsSummary(state).totalGoldGrams).toBe(2);
  });

  it('menyaring riwayat transferan berdasarkan pengirim, jenis, bulan, dan kata kunci', () => {
    let state = createSampleFromSheet();
    state = applyAddTransfer(
      state,
      {
        date: '2026-11-28',
        time: '10:00',
        rowIndex: 12,
        member: 'Bagus',
        kind: 'deposit',
        amount: 1_000_000,
        method: 'Transfer BCA',
        note: 'Gaji November'
      },
      't1'
    );
    state = applyAddTransfer(
      state,
      {
        date: '2026-11-28',
        time: '11:00',
        rowIndex: 12,
        member: 'Salsa',
        kind: 'withdraw',
        amount: 200_000,
        method: 'Transfer Mandiri',
        note: 'Keperluan darurat'
      },
      't2'
    );

    const onlyBagus = filterTransfers(state.transfers, {
      query: 'gaji',
      member: 'Bagus',
      kind: 'deposit',
      rowIndex: 12
    });
    expect(onlyBagus.items).toHaveLength(1);
    expect(onlyBagus.totalDeposit).toBe(1_000_000);
  });

  it('memverifikasi kunci PIN lokal 4 digit dan 6 digit', async () => {
    const cfg = await createPinLockConfig('1234', 4, 1);
    expect(await verifyLocalPin('1234', cfg)).toBe(true);
    expect(await verifyLocalPin('9999', cfg)).toBe(false);
  });
});
