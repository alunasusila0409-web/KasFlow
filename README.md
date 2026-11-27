# KasFlow - Sistem Manajemen Kas Kelas & Organisasi

Aplikasi pencatatan kas otomatis untuk bendahara kelas maupun organisasi dengan **sistem login cerdas multi-role (Siswa & Admin)** serta tema warna kuning (*Amber/Yellow*) yang modern dan bersih. Dibuat murni menggunakan **HTML, CSS (Tailwind), dan JavaScript**, sehingga dapat dibuka dan dijalankan langsung di browser lokal Anda tanpa memerlukan server atau instalasi apa pun.

---

## 🔐 Alur Masuk: Sign In & Login

Sistem KasFlow dirancang sangat praktis: **Menu Sign In hanya diperlukan saat pertama kali masuk ke website**. Seterusnya pengguna (Admin Bendahara maupun Siswa) hanya perlu menggunakan menu **Login**.

### 1. ✨ Sign In (Hanya Diperlukan Saat Pertama Kali Masuk)
Menu Sign In digunakan untuk inisialisasi kelas dan akun bendahara:
- **Nama Sekolah / Instansi**: misal *SMK Negeri 1*
- **Tingkatan Kelas dan Jurusan (Huruf Kapital)**: misal **`X TKJ`** (atau *XI RPL*, *XII AKL*)
- **Identitas Huruf Kelas**: misal **`A`** (atau *B*, *C*)
- **Nomor Urut Absen Admin**: misal **`01`**
- **Nama Lengkap Admin / Bendahara**: misal *Siti Rahmawati (Bendahara)*
- **Password Admin**: default bawaan *admin123*

**ID Admin Otomatis Dibuat: `A101`**
- **Huruf Pertama (`A`)**: Identitas kelas Anda
- **Angka Pertama (`1`)**: Tanda bahwa users adalah **Admin**
- **2 Angka Terakhir (`01`)**: Nomor urut absen Anda

---

### 2. 🔑 Login (Digunakan Seterusnya)
Setelah akun kelas terdaftar, pengguna cukup masuk melalui form Login:
- **Nama Sekolah**: misal *SMK Negeri 1*
- **Tingkatan Kelas dan Jurusan**: menggunakan huruf kapital, contoh **`X TKJ`** (otomatis diubah ke huruf kapital)
- **ID Pengguna**:
  - 🛡️ **Sebagai Admin (Bendahara)**: Masukkan ID seperti **`A101`**
    - `A` = Identitas kelas
    - `1` = Tanda status Admin
    - `01` = Nomor absen
  - 🎓 **Sebagai Siswa / Anggota Kas**: Masukkan ID seperti **`A001`**
    - `A` = Identitas kelas
    - `0` = Tanda status Siswa biasa
    - `01` = Nomor absen

*Sistem secara otomatis mendeteksi role pengguna berdasarkan ID yang diketik secara real-time.*

---

## 🌟 Hak Akses & Fitur Utama

### 🛡️ Dashboard Admin (Bendahara)
- **Monitoring Saldo Kas Real-time**: Pemasukan, Pengeluaran, dan Saldo Akhir.
- **Pencatatan Kas Masuk Siswa**: Catat setoran per bulan (Tunai, QRIS, Transfer, E-Wallet) dengan efek selebrasi.
- **Pencatatan Beban & Pengeluaran Kas**: Transparansi pengeluaran kelas.
- **Buku Kas Induk (Matriks 12 Bulan)**: Pelunasan 1-klik dan ceklis status 12 bulan seluruh siswa.
- **Kelola Data Siswa**: Tambah siswa baru dengan auto-generate ID `A001`, `A002`, atau import massal.
- **Rekap Finansial & Ekspor**: Unduh laporan ke format Excel/CSV serta cetak PDF resmi siap tanda tangan.

### 🎓 Portal Siswa
- Melihat riwayat kas pribadi dan sisa tunggakan kas.
- Ceklis pelunasan 12 bulan (Januari - Desember).
- Portal pembayaran QRIS dan daftar rekening/e-wallet.
- Tombol konfirmasi otomatis via WhatsApp langsung ke nomor bendahara.

---

## 🚀 Cara Menjalankan Website

1. Buka folder proyek:
   ```text
   C:\Users\ACER\.gemini\antigravity\scratch\kas-bendahara
   ```
2. **Klik dua kali** pada file [**`index.html`**](file:///C:/Users/ACER/.gemini/antigravity/scratch/kas-bendahara/index.html) untuk langsung membukanya di browser favorit Anda (Google Chrome, Microsoft Edge, Mozilla Firefox).
3. **Kredensial Pengujian (Demo)**:
   - **Login Admin**:
     - Sekolah: `SMK Negeri 1`
     - Tingkat & Jurusan: `X TKJ`
     - ID Admin: `A101`
     - Password (opsional): `admin123`
   - **Login Siswa**:
     - Sekolah: `SMK Negeri 1`
     - Tingkat & Jurusan: `X TKJ`
     - ID Siswa: `A001` (atau `A002`, `A003`...)
