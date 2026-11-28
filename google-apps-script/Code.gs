/**
 * TABUNGAN MASA DEPAN (BAGUS & SALSA) - GOOGLE APPS SCRIPT
 * Dirancang khusus untuk terhubung langsung ke Google Sheet tabungan bersama
 * yang sudah berjalan (tab utama: "bismillah ") TANPA merusak data dan rumus lama.
 *
 * Cara pasang (3 menit):
 * 1. Buka Google Sheet Tabungan Anda > menu Extensions (Ekstensi) > Apps Script.
 * 2. Tempel seluruh kode ini dan ubah DEFAULT_SECRET_PIN di bawah dengan PIN rahasia Anda berdua.
 * 3. Jalankan fungsi `setupDatabase` 1x untuk membuat tab pendamping `Riwayat_Transfer`,
 *    `Pengaturan_App`, dan folder bukti transfer di Google Drive.
 * 4. Klik Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 5. Salin Web App URL & masukkan bersama PIN ke HP Bagus dan HP Salsa.
 */

const DEFAULT_SECRET_PIN = "123456"; // <-- GANTI DENGAN PIN RAHASIA BAGUS & SALSA
const DRIVE_FOLDER_NAME = "Tabungan Masa Depan - Bukti Transfer";

const MAIN_SHEET_TARGET = "bismillah";
const SHEET_HISTORY = "Riwayat_Transfer";
const SHEET_SETTINGS = "Pengaturan_App";

const FIRST_MONTH_ROW = 2;
const LAST_MONTH_ROW = 26; // 25 bulan: Jan 2026 (row 2) s/d Jan 2028 (row 26)
const START_YEAR = 2026;

const MONTH_NAMES_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

/**
 * Jalankan fungsi ini 1x dari toolbar Apps Script untuk menyiapkan tab pendamping & folder Drive.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  findMainSheet_(ss);

  ensureSheet_(ss, SHEET_HISTORY, [
    "id",
    "tanggal",
    "waktu",
    "baris_bulan",
    "periode_label",
    "pengirim",
    "jenis",
    "nominal",
    "metode",
    "catatan",
    "bukti_file_id",
    "bukti_url",
    "dibuat_pada"
  ]);

  const settingsSheet = ensureSheet_(ss, SHEET_SETTINGS, ["kunci", "nilai"]);
  const settingsMap = getSettingsMap_(settingsSheet);

  if (!settingsMap.secret_pin) {
    setSetting_(settingsSheet, "secret_pin", DEFAULT_SECRET_PIN);
  }

  if (!settingsMap.drive_folder_id) {
    const folderId = getOrCreateReceiptFolder_();
    setSetting_(settingsSheet, "drive_folder_id", folderId);
  }

  return {
    ok: true,
    message: "Google Sheet Tabungan Masa Depan & folder Drive siap digunakan."
  };
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: "Tabungan Masa Depan API (Bagus & Salsa)",
    status: "ready"
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: "Body permintaan kosong." });
    }

    const req = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    setupDatabase();

    const settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
    const settings = getSettingsMap_(settingsSheet);
    const expectedPin = String(settings.secret_pin || DEFAULT_SECRET_PIN).trim();

    if (String(req.token || "").trim() !== expectedPin) {
      return jsonResponse_({
        ok: false,
        error: "PIN Rahasia tidak cocok. Periksa kembali PIN di Pengaturan."
      });
    }

    switch (req.action) {
      case "ping":
        return jsonResponse_({
          ok: true,
          spreadsheetName: ss.getName(),
          spreadsheetUrl: ss.getUrl()
        });

      case "syncAll":
        return jsonResponse_(handleSyncAll_(ss));

      case "addTransfer":
        return jsonResponse_(handleAddTransfer_(ss, settings, req.payload));

      case "updateTransfer":
        return jsonResponse_(handleUpdateTransfer_(ss, settings, req.payload));

      case "deleteTransfer":
        return jsonResponse_(handleDeleteTransfer_(ss, req.payload));

      case "updateMonthRow":
        return jsonResponse_(handleUpdateMonthRow_(ss, req.payload));

      case "addGold":
        return jsonResponse_(handleAddGold_(ss, req.payload));

      case "updateGold":
        return jsonResponse_(handleUpdateGold_(ss, req.payload));

      case "deleteGold":
        return jsonResponse_(handleDeleteGold_(ss, req.payload));

      default:
        return jsonResponse_({ ok: false, error: "Aksi tidak dikenali: " + req.action });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    lock.releaseLock();
  }
}

function handleSyncAll_(ss) {
  const mainSheet = findMainSheet_(ss);
  const historySheet = ss.getSheetByName(SHEET_HISTORY);

  // Baca tabel 25 bulan (baris 2..26, kolom A..F)
  const monthRowsRaw = mainSheet
    .getRange(FIRST_MONTH_ROW, 1, LAST_MONTH_ROW - FIRST_MONTH_ROW + 1, 6)
    .getValues();

  const months = [];
  for (var i = 0; i < monthRowsRaw.length; i++) {
    const rowIndex = FIRST_MONTH_ROW + i;
    const year = START_YEAR + Math.floor(i / 12);
    const monthNum = (i % 12) + 1;
    const monthShort = String(monthRowsRaw[i][0] || MONTH_NAMES_ID[i % 12]).trim();
    const periodKey = year + "-" + (monthNum < 10 ? "0" + monthNum : String(monthNum));

    const target = Number(monthRowsRaw[i][1]) || 0;
    const salsa = Number(monthRowsRaw[i][2]) || 0;
    const bagus = Number(monthRowsRaw[i][3]) || 0;
    const total = Number(monthRowsRaw[i][4]);
    const surplus = Number(monthRowsRaw[i][5]);

    months.push({
      rowIndex: rowIndex,
      periodKey: periodKey,
      monthLabel: monthShort + " " + year,
      monthShort: monthShort,
      year: year,
      target: target,
      salsa: salsa,
      bagus: bagus,
      total: isNaN(total) ? salsa + bagus : total,
      surplus: isNaN(surplus) ? Math.max(0, salsa + bagus - target) : surplus
    });
  }

  // Baca tabel konversi emas (baris 2..26, kolom H..L)
  const goldRowsRaw = mainSheet
    .getRange(FIRST_MONTH_ROW, 8, LAST_MONTH_ROW - FIRST_MONTH_ROW + 1, 5)
    .getValues();

  const goldConversions = [];
  for (var g = 0; g < goldRowsRaw.length; g++) {
    const rowIndex = FIRST_MONTH_ROW + g;
    const noVal = goldRowsRaw[g][0];
    const dateVal = goldRowsRaw[g][1];
    const grams = Number(goldRowsRaw[g][2]) || 0;
    const goldPrice = Number(goldRowsRaw[g][3]) || 0;
    const buybackPrice = Number(goldRowsRaw[g][4]) || 0;

    if (grams > 0 || goldPrice > 0 || buybackPrice > 0) {
      goldConversions.push({
        rowIndex: rowIndex,
        no: Number(noVal) || goldConversions.length + 1,
        purchaseDate: formatDateCell_(dateVal),
        grams: grams,
        goldPrice: goldPrice,
        buybackPrice: buybackPrice
      });
    }
  }

  // Baca riwayat transfer rinci dari tab Riwayat_Transfer
  const transfers = readObjects_(historySheet).map(function (r) {
    return {
      id: String(r.id),
      date: formatDateCell_(r.tanggal),
      time: formatTimeCell_(r.waktu),
      rowIndex: Number(r.baris_bulan) || FIRST_MONTH_ROW,
      periodLabel: String(r.periode_label || ""),
      member: String(r.pengirim) === "Salsa" ? "Salsa" : "Bagus",
      kind: String(r.jenis) === "withdraw" ? "withdraw" : "deposit",
      amount: Number(r.nominal) || 0,
      method: String(r.metode || "Transfer Bank"),
      note: String(r.catatan || ""),
      receiptFileId: String(r.bukti_file_id || ""),
      receiptUrl: String(r.bukti_url || ""),
      createdAt: String(r.dibuat_pada || "")
    };
  });

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    mainSheetName: mainSheet.getName(),
    months: months,
    transfers: transfers.reverse(),
    goldConversions: goldConversions
  };
}

function handleAddTransfer_(ss, settings, payload) {
  const mainSheet = findMainSheet_(ss);
  const historySheet = ss.getSheetByName(SHEET_HISTORY);

  const rowIndex = validateRowIndex_(payload.rowIndex);
  const member = payload.member === "Salsa" ? "Salsa" : "Bagus";
  const kind = payload.kind === "withdraw" ? "withdraw" : "deposit";
  const amount = Math.round(Math.abs(Number(payload.amount) || 0));

  if (amount <= 0) {
    throw new Error("Nominal transferan harus lebih dari Rp 0.");
  }

  var receiptFileId = "";
  var receiptUrl = "";
  if (payload.receiptBase64) {
    const savedFile = saveReceiptToDrive_(
      settings.drive_folder_id,
      payload.receiptBase64,
      payload.receiptFileName || ("bukti_" + member + "_" + payload.date + "_" + new Date().getTime() + ".jpg")
    );
    receiptFileId = savedFile.id;
    receiptUrl = savedFile.url;
  }

  // Perbarui sel bulanan di tab bismillah dengan delta (aman untuk angka lama)
  const delta = kind === "withdraw" ? -amount : amount;
  applyCellDelta_(mainSheet, rowIndex, member, delta);

  const id = String(payload.id || "tmd_" + new Date().getTime());
  const periodLabel = String(payload.periodLabel || getPeriodLabelForRow_(rowIndex));

  historySheet.appendRow([
    id,
    "'" + String(payload.date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")),
    "'" + String(payload.time || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "HH:mm")),
    rowIndex,
    periodLabel,
    member,
    kind,
    amount,
    String(payload.method || "Transfer Bank"),
    String(payload.note || ""),
    receiptFileId,
    receiptUrl,
    new Date().toISOString()
  ]);

  return handleSyncAll_(ss);
}

function handleUpdateTransfer_(ss, settings, payload) {
  const mainSheet = findMainSheet_(ss);
  const historySheet = ss.getSheetByName(SHEET_HISTORY);
  const data = historySheet.getDataRange().getValues();
  const targetId = String(payload.id || "");

  var foundSheetRow = -1;
  var oldRow = null;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === targetId) {
      foundSheetRow = i + 1;
      oldRow = data[i];
      break;
    }
  }

  if (foundSheetRow === -1 || !oldRow) {
    throw new Error("Catatan transferan yang akan diubah tidak ditemukan.");
  }

  const newRowIndex = validateRowIndex_(payload.rowIndex);
  const newMember = payload.member === "Salsa" ? "Salsa" : "Bagus";
  const newKind = payload.kind === "withdraw" ? "withdraw" : "deposit";
  const newAmount = Math.round(Math.abs(Number(payload.amount) || 0));

  if (newAmount <= 0) {
    throw new Error("Nominal transferan harus lebih dari Rp 0.");
  }

  const oldRowIndex = validateRowIndex_(oldRow[3]);
  const oldMember = String(oldRow[5]) === "Salsa" ? "Salsa" : "Bagus";
  const oldKind = String(oldRow[6]) === "withdraw" ? "withdraw" : "deposit";
  const oldAmount = Math.round(Math.abs(Number(oldRow[7]) || 0));

  // 1. Batalkan efek transferan lama pada sel tab bismillah
  const revertDelta = oldKind === "withdraw" ? oldAmount : -oldAmount;
  applyCellDelta_(mainSheet, oldRowIndex, oldMember, revertDelta);

  // 2. Terapkan efek transferan baru pada sel tab bismillah
  const applyDelta = newKind === "withdraw" ? -newAmount : newAmount;
  applyCellDelta_(mainSheet, newRowIndex, newMember, applyDelta);

  var receiptFileId = String(oldRow[10] || "");
  var receiptUrl = String(oldRow[11] || "");
  if (payload.receiptBase64) {
    const savedFile = saveReceiptToDrive_(
      settings.drive_folder_id,
      payload.receiptBase64,
      payload.receiptFileName || ("bukti_" + newMember + "_" + payload.date + "_" + new Date().getTime() + ".jpg")
    );
    receiptFileId = savedFile.id;
    receiptUrl = savedFile.url;
  }

  const periodLabel = String(payload.periodLabel || getPeriodLabelForRow_(newRowIndex));

  historySheet.getRange(foundSheetRow, 2, 1, 11).setValues([[
    "'" + String(payload.date || formatDateCell_(oldRow[1])),
    "'" + String(payload.time || formatTimeCell_(oldRow[2])),
    newRowIndex,
    periodLabel,
    newMember,
    newKind,
    newAmount,
    String(payload.method || "Transfer Bank"),
    String(payload.note || ""),
    receiptFileId,
    receiptUrl
  ]]);

  return handleSyncAll_(ss);
}

function handleDeleteTransfer_(ss, payload) {
  const mainSheet = findMainSheet_(ss);
  const historySheet = ss.getSheetByName(SHEET_HISTORY);
  const data = historySheet.getDataRange().getValues();
  const targetId = String(payload.id || "");

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === targetId) {
      const oldRowIndex = validateRowIndex_(data[i][3]);
      const oldMember = String(data[i][5]) === "Salsa" ? "Salsa" : "Bagus";
      const oldKind = String(data[i][6]) === "withdraw" ? "withdraw" : "deposit";
      const oldAmount = Math.round(Math.abs(Number(data[i][7]) || 0));

      const revertDelta = oldKind === "withdraw" ? oldAmount : -oldAmount;
      applyCellDelta_(mainSheet, oldRowIndex, oldMember, revertDelta);

      historySheet.deleteRow(i + 1);
      break;
    }
  }

  return handleSyncAll_(ss);
}

function handleUpdateMonthRow_(ss, payload) {
  const mainSheet = findMainSheet_(ss);
  const rowIndex = validateRowIndex_(payload.rowIndex);

  if (payload.target !== undefined && payload.target !== null && !isNaN(Number(payload.target))) {
    mainSheet.getRange(rowIndex, 2).setValue(Math.max(0, Math.round(Number(payload.target))));
  }
  if (payload.salsa !== undefined && payload.salsa !== null && !isNaN(Number(payload.salsa))) {
    mainSheet.getRange(rowIndex, 3).setValue(Math.round(Number(payload.salsa)));
  }
  if (payload.bagus !== undefined && payload.bagus !== null && !isNaN(Number(payload.bagus))) {
    mainSheet.getRange(rowIndex, 4).setValue(Math.round(Number(payload.bagus)));
  }

  return handleSyncAll_(ss);
}

function handleAddGold_(ss, payload) {
  const mainSheet = findMainSheet_(ss);
  const goldRange = mainSheet.getRange(FIRST_MONTH_ROW, 8, LAST_MONTH_ROW - FIRST_MONTH_ROW + 1, 5).getValues();

  var targetRow = -1;
  var nextNo = 1;
  for (var i = 0; i < goldRange.length; i++) {
    const hasData = (Number(goldRange[i][2]) || 0) > 0 || (Number(goldRange[i][3]) || 0) > 0;
    if (hasData) {
      nextNo++;
    } else if (targetRow === -1) {
      targetRow = FIRST_MONTH_ROW + i;
    }
  }

  if (targetRow === -1) {
    throw new Error("Slot baris konversi emas (baris 2-26) sudah penuh.");
  }

  const grams = Number(payload.grams) || 0;
  const goldPrice = Math.round(Number(payload.goldPrice) || 0);
  const buybackPrice = Math.round(Number(payload.buybackPrice) || 0);

  if (grams <= 0 || goldPrice <= 0) {
    throw new Error("Gram emas dan harga pembelian wajib lebih dari 0.");
  }

  mainSheet.getRange(targetRow, 8, 1, 5).setValues([[
    nextNo,
    "'" + String(payload.purchaseDate || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")),
    grams,
    goldPrice,
    buybackPrice
  ]]);

  return handleSyncAll_(ss);
}

function handleUpdateGold_(ss, payload) {
  const mainSheet = findMainSheet_(ss);
  const rowIndex = validateRowIndex_(payload.rowIndex);
  const grams = Number(payload.grams) || 0;
  const goldPrice = Math.round(Number(payload.goldPrice) || 0);
  const buybackPrice = Math.round(Number(payload.buybackPrice) || 0);

  if (grams <= 0 || goldPrice <= 0) {
    throw new Error("Gram emas dan harga pembelian wajib lebih dari 0.");
  }

  const currentNo = Number(mainSheet.getRange(rowIndex, 8).getValue()) || (rowIndex - 1);
  mainSheet.getRange(rowIndex, 8, 1, 5).setValues([[
    currentNo,
    "'" + String(payload.purchaseDate || ""),
    grams,
    goldPrice,
    buybackPrice
  ]]);

  return handleSyncAll_(ss);
}

function handleDeleteGold_(ss, payload) {
  const mainSheet = findMainSheet_(ss);
  const rowIndex = validateRowIndex_(payload.rowIndex);
  mainSheet.getRange(rowIndex, 8, 1, 5).clearContent();
  return handleSyncAll_(ss);
}

function applyCellDelta_(mainSheet, rowIndex, member, delta) {
  const col = member === "Salsa" ? 3 : 4; // C = Salsa, D = Bagus
  const cell = mainSheet.getRange(rowIndex, col);
  const currentVal = Number(cell.getValue()) || 0;
  cell.setValue(Math.round(currentVal + delta));
}

function validateRowIndex_(rawRow) {
  const row = Number(rawRow);
  if (!Number.isFinite(row) || row < FIRST_MONTH_ROW || row > LAST_MONTH_ROW) {
    throw new Error("Periode bulan tidak valid (harus antara baris 2 sampai 26).");
  }
  return Math.round(row);
}

function getPeriodLabelForRow_(rowIndex) {
  const idx = rowIndex - FIRST_MONTH_ROW;
  const year = START_YEAR + Math.floor(idx / 12);
  return MONTH_NAMES_ID[idx % 12] + " " + year;
}

function findMainSheet_(ss) {
  const sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === MAIN_SHEET_TARGET) {
      return sheets[i];
    }
  }
  return sheets[0];
}

function saveReceiptToDrive_(folderId, dataUrlOrBase64, fileName) {
  var folder;
  try {
    folder = folderId ? DriveApp.getFolderById(folderId) : null;
  } catch (_) {
    folder = null;
  }
  if (!folder) {
    folder = DriveApp.getFolderById(getOrCreateReceiptFolder_());
  }

  var rawBase64 = String(dataUrlOrBase64);
  var mimeType = "image/jpeg";
  if (rawBase64.indexOf("base64,") !== -1) {
    const parts = rawBase64.split("base64,");
    const header = parts[0];
    rawBase64 = parts[1];
    const mimeMatch = header.match(/data:([^;]+);/);
    if (mimeMatch && mimeMatch[1]) {
      mimeType = mimeMatch[1];
    }
  }

  const bytes = Utilities.base64Decode(rawBase64);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    id: file.getId(),
    url: "https://drive.google.com/uc?export=view&id=" + file.getId()
  };
}

function getOrCreateReceiptFolder_() {
  const existing = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next().getId();
  }
  return DriveApp.createFolder(DRIVE_FOLDER_NAME).getId();
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#1B4332");
    headerRange.setFontColor("#FFFFFF");
    headerRange.setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getSettingsMap_(sheet) {
  const rows = sheet.getDataRange().getValues();
  const map = {};
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][0]) {
      map[String(rows[i][0])] = String(rows[i][1]);
    }
  }
  return map;
}

function setSetting_(sheet, key, value) {
  const rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
}

function readObjects_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0].map(function (h) {
    return String(h).trim();
  });
  const list = [];
  for (var i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;
    const obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = row[j];
    }
    list.push(obj);
  }
  return list;
}

function formatDateCell_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]") {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val).replace(/^'/, "");
}

function formatTimeCell_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]") {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "HH:mm");
  }
  return String(val).replace(/^'/, "");
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
