# Panduan Menghubungkan "Tabungan Masa Depan" ke Google Sheet yang Sudah Berjalan

Skrip [Code.gs](./Code.gs) ini dibuat khusus mengikuti struktur tab **`bismillah `** di Google Sheet Anda (Target Bulanan `Rp 3.500.000`, kolom Tabungan Salsa `C2:C26`, Tabungan Bagus `D2:D26`, Total & Kelebihan `E:F`, Target Tahun Depan `B29`, Total Target `B27`, serta Konversi Emas `H2:L26`). **Tidak ada rumus atau data lama yang dihapus.**

---

## Langkah 1: Pasang `Code.gs` di Google Sheet Anda
1. Buka Google Sheet Tabungan Bersama Anda yang sudah berjalan.
2. Klik menu **Extensions (Ekstensi) > Apps Script**.
3. Hapus kode kosong yang ada, lalu salin seluruh isi [Code.gs](./Code.gs) dan tempelkan ke editor.
4. Pada baris `const DEFAULT_SECRET_PIN = "123456";`, ganti `"123456"` menjadi **PIN rahasia milik Bagus & Salsa** (misalnya `"bismillah2026"`).
5. Simpan dengan **Ctrl+S**.

## Langkah 2: Jalankan `setupDatabase` (1 Kali Saja)
1. Di toolbar atas editor Apps Script, pilih fungsi **`setupDatabase`** lalu klik **Run (Jalankan)**.
2. Jika muncul permintaan izin Google: klik **Review permissions > Pilih akun Google Anda > Advanced > Go to ... (unsafe) > Allow**.
3. Skrip akan otomatis menambahkan 2 tab pendamping tanpa menyentuh tab `bismillah `:
   - **`Riwayat_Transfer`**: menyimpan rincian tiap transferan (tanggal, jam, pengirim Bagus/Salsa, nominal, metode, catatan, dan link foto bukti transfer).
   - **`Pengaturan_App`**: menyimpan PIN rahasia dan ID folder Google Drive.
   - Folder **`Tabungan Masa Depan - Bukti Transfer`** di Google Drive untuk menyimpan foto bukti transfer.

## Langkah 3: Deploy sebagai Web App
1. Klik tombol biru **Deploy > New deployment**.
2. Klik ikon roda gigi di sebelah *Select type* > pilih **Web app**.
3. Atur:
   - **Description:** `Tabungan Masa Depan API v1`
   - **Execute as:** `Me` (akun Google pemilik Sheet)
   - **Who has access:** **`Anyone`** *(tetap aman karena setiap permintaan wajib mengirim PIN Rahasia Anda berdua)*.
4. Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.

## Langkah 4: Hubungkan di HP Bagus & HP Salsa
1. Buka aplikasi **Tabungan Masa Depan** di HP Bagus (Android) dan HP Salsa (Android/iPhone).
2. Ketuk tombol **Google Sheet** di pojok kanan atas, masukkan **Web app URL** dan **PIN Rahasia** yang sama.
3. Pilih identitas perangkat (**Saya: Bagus** di HP Bagus, **Saya: Salsa** di HP Salsa) agar tombol input otomatis menyesuaikan.
4. *(Opsional keamanan)* Kembalikan akses berbagi Google Sheet Anda dari *"Siapa saja yang memiliki link"* menjadi **Terbatas (Restricted)** — aplikasi tetap berjalan normal karena komunikasi dilakukan lewat Apps Script milik Anda sendiri!
