import { formatGrams, formatRupiah, formatTanggalIndo, getTodayIso } from './format';
import { computeSavingsSummary } from './savingsEngine';
import type { SavingsState } from './types';

export function buildWhatsappSummaryText(state: SavingsState): string {
  const s = computeSavingsSummary(state);
  const today = formatTanggalIndo(getTodayIso(), true);

  const lines: string[] = [
    `REKAP TABUNGAN MASA DEPAN (BAGUS & SALSA)`,
    `Update: ${today}`,
    `--------------------------------`,
    `Total Terkumpul : ${formatRupiah(s.totalCollected)}`,
    `- Di Rekening   : ${formatRupiah(s.cashInAccount)}`,
    `- Konversi Emas : ${formatGrams(s.totalGoldGrams)} (${formatRupiah(s.totalGoldCost)})`,
    ``,
    `Kontribusi:`,
    `- Bagus : ${formatRupiah(s.totalBagus)}`,
    `- Salsa : ${formatRupiah(s.totalSalsa)}`,
    ``,
    `Progres Target:`,
    `- Target Tahun Depan (${formatRupiah(s.nextYearTarget)}): ${s.nextYearProgressPct}% | Kurang ${formatRupiah(s.nextYearShortfall)}`,
    `- Total Target 25 Bln (${formatRupiah(s.totalTargetAll)}): ${s.allProgressPct}% | Kurang ${formatRupiah(s.totalShortfallAll)}`
  ];

  return lines.join('\n');
}

export function exportRecapCsv(state: SavingsState): void {
  const headers = [
    'Bulan',
    'Target Bulanan (Rp)',
    'Tabungan Salsa (Rp)',
    'Tabungan Bagus (Rp)',
    'Total Bulan Ini (Rp)',
    'Kelebihan Bulan Ini (Rp)'
  ];

  const rows = state.months.map((m) => [
    m.monthLabel,
    String(m.target),
    String(m.salsa),
    String(m.bagus),
    String(m.total),
    String(m.surplus)
  ]);

  const csvContent = [headers, ...rows]
    .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Rekap_Tabungan_Masa_Depan_${getTodayIso()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportRecapPdf(state: SavingsState): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableMod = await import('jspdf-autotable');
  const autoTable = autoTableMod.default;
  const s = computeSavingsSummary(state);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(27, 67, 50);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('Tabungan Masa Depan - Bagus & Salsa', 14, 12);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Rekap Keseluruhan per ${formatTanggalIndo(getTodayIso(), true)}`, 14, 19);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Terkumpul: ${formatRupiah(s.totalCollected)}`, 14, 37);
  doc.text(`Di Rekening: ${formatRupiah(s.cashInAccount)}`, 14, 43);
  doc.text(`Total Emas: ${formatGrams(s.totalGoldGrams)} (${formatRupiah(s.totalGoldCost)})`, 105, 37);
  doc.text(
    `Bagus: ${formatRupiah(s.totalBagus)} | Salsa: ${formatRupiah(s.totalSalsa)}`,
    105,
    43
  );
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Target Tahun Depan: ${formatRupiah(s.nextYearTarget)} (Kurang ${formatRupiah(s.nextYearShortfall)})`,
    14,
    50
  );
  doc.text(
    `Total Target 25 Bulan: ${formatRupiah(s.totalTargetAll)} (Kurang ${formatRupiah(s.totalShortfallAll)})`,
    14,
    56
  );

  autoTable(doc, {
    startY: 62,
    head: [['Bulan', 'Target', 'Salsa', 'Bagus', 'Total', 'Kelebihan']],
    body: state.months.map((m) => [
      m.monthLabel,
      formatRupiah(m.target),
      formatRupiah(m.salsa),
      formatRupiah(m.bagus),
      formatRupiah(m.total),
      formatRupiah(m.surplus)
    ]),
    styles: { fontSize: 8.2, cellPadding: 2.2 },
    headStyles: { fillColor: [27, 67, 50], textColor: 255 }
  });

  doc.save(`Rekap_Tabungan_Masa_Depan_${getTodayIso()}.pdf`);
}
