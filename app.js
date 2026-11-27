/**
 * KasFlow - Sistem Manajemen Kas Kelas & Organisasi
 * Local Browser Client-Side Application with Multi-Role Login (Siswa & Admin)
 */

// ================= CONSTANTS & MONTHS =================
const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

// Helper: Format to Indonesian Rupiah
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(amount || 0);
}

// Helper: Format Date Indonesian
function formatDateIndo(dateStr) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = parseInt(parts[2], 10);
  const m = parseInt(parts[1], 10) - 1;
  const y = parts[0];
  return `${d} ${MONTH_SHORT[m] || ''} ${y}`;
}

// ================= PARSER CLASS ID =================
// Format Standar: 4 Karakter (Huruf Kelas, Angka Penanda Role: 1=Admin, 0=Siswa, 2 Angka Absen)
// Contoh:
// - A001: A (Kelas A), 0 (Siswa), 01 (No. Absen 01)
// - A101: A (Kelas A), 1 (Tanda Admin), 01 (No. Absen 01)
function parseClassId(rawId) {
  if (!rawId) return null;
  const clean = rawId.trim().toUpperCase();

  // 1. Format Standar 4 Karakter: A001 (Siswa) atau A101 (Admin)
  const regexStd = /^([A-Z])([0-9])([0-9]{2})$/;
  const matchStd = clean.match(regexStd);
  if (matchStd) {
    const identitasKelas = matchStd[1];
    const roleFlag = matchStd[2]; // '1' = admin, '0' = siswa/user
    const isAdmin = roleFlag === '1';
    const absen = parseInt(matchStd[3], 10);
    const absenStr = matchStd[3];

    return {
      raw: clean,
      type: 'standard',
      identitasKelas: identitasKelas,
      roleFlag: roleFlag,
      isAdmin: isAdmin,
      roleName: isAdmin ? 'Admin / Bendahara' : 'Siswa / Anggota',
      absen: absen,
      absenStr: absenStr,
      jurusan: '',
      tingkat: 0,
      tingkatStr: '',
      urutanKelas: 1,
      urutanKelasStr: identitasKelas,
      formattedClass: `Kelas ${identitasKelas}`
    };
  }

  // 2. Format Toleransi 3 Karakter: A01 atau A11
  const regexShort = /^([A-Z])([0-1])([0-9])$/;
  const matchShort = clean.match(regexShort);
  if (matchShort) {
    const identitasKelas = matchShort[1];
    const roleFlag = matchShort[2];
    const isAdmin = roleFlag === '1';
    const absen = parseInt(matchShort[3], 10);
    const absenStr = String(absen).padStart(2, '0');

    return {
      raw: `${identitasKelas}${roleFlag}${absenStr}`,
      type: 'standard',
      identitasKelas: identitasKelas,
      roleFlag: roleFlag,
      isAdmin: isAdmin,
      roleName: isAdmin ? 'Admin / Bendahara' : 'Siswa / Anggota',
      absen: absen,
      absenStr: absenStr,
      jurusan: '',
      tingkat: 0,
      tingkatStr: '',
      urutanKelas: 1,
      urutanKelasStr: identitasKelas,
      formattedClass: `Kelas ${identitasKelas}`
    };
  }

  // 3. Fallback Format Legacy 8 Karakter: TK100303
  const regexLegacy = /^([A-Z]{2})([0-9]{2})([0-9]{2})([0-9]{2})$/;
  const matchLegacy = clean.match(regexLegacy);
  if (matchLegacy) {
    const jurusan = matchLegacy[1];
    const tingkat = parseInt(matchLegacy[2], 10);
    const urutanKelas = parseInt(matchLegacy[3], 10);
    const absen = parseInt(matchLegacy[4], 10);

    return {
      raw: clean,
      type: 'legacy',
      identitasKelas: jurusan,
      roleFlag: '0',
      isAdmin: false,
      roleName: 'Siswa / Anggota',
      jurusan: jurusan,
      tingkat: tingkat,
      urutanKelas: urutanKelas,
      absen: absen,
      tingkatStr: matchLegacy[2],
      urutanKelasStr: matchLegacy[3],
      absenStr: matchLegacy[4],
      formattedClass: `Kelas ${tingkat} ${jurusan} ${urutanKelas}`
    };
  }

  return null;
}

// ================= DEFAULT CONFIGURATION =================
const DEFAULT_SETTINGS = {
  schoolName: 'SMK Negeri 1',
  classGrade: 'X TKJ',
  classLetter: 'A',
  orgName: 'X TKJ',
  period: '2026/2027',
  classPrefix: 'A0',
  adminId: 'A101',
  monthlyFee: 10000,
  treasurerName: 'Bendahara Kas',
  treasurerPhone: '',
  leaderName: '',
  leaderTitle: 'Ketua Kelas',
  adminEmail: 'admin@kasflow.com',
  adminPassword: 'admin123',
  qrisImage: 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=KASFLOW%20BENDAHARA%20RESMI',
  accounts: [
    { id: '1', bank: 'BCA (Bank Central Asia)', number: '1234567890', name: 'BENDAHARA KAS' },
    { id: '2', bank: 'DANA / GoPay / ShopeePay', number: '081234567890', name: 'BENDAHARA KAS' }
  ]
};

// ================= STATE MANAGEMENT =================
class KasApp {
  constructor() {
    this.students = [];
    this.payments = [];
    this.expenses = [];
    this.settings = {};
    this.currentTab = 'dashboard';
    this.chartInstance = null;
    this.currentUser = null; // Session object: { role: 'admin' | 'siswa', ... }

    this.init();
  }

  init() {
    this.loadFromStorage();
    this.setupTheme();
    this.setupEventListeners();
    this.checkSession();
  }

  loadFromStorage() {
    const storedSettings = localStorage.getItem('kas_settings');
    const storedStudents = localStorage.getItem('kas_students');
    const storedPayments = localStorage.getItem('kas_payments');
    const storedExpenses = localStorage.getItem('kas_expenses');

    this.settings = storedSettings ? JSON.parse(storedSettings) : JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    this.students = storedStudents ? JSON.parse(storedStudents) : [];
    this.payments = storedPayments ? JSON.parse(storedPayments) : [];
    this.expenses = storedExpenses ? JSON.parse(storedExpenses) : [];

    // Ensure defaults for admin credentials and class info if absent
    if (!this.settings.adminEmail) this.settings.adminEmail = 'admin@kasflow.com';
    if (!this.settings.adminPassword) this.settings.adminPassword = 'admin123';
    if (!this.settings.classGrade) this.settings.classGrade = 'X TKJ';
    if (!this.settings.classLetter) this.settings.classLetter = 'A';
    if (!this.settings.classPrefix) this.settings.classPrefix = 'A0';
    if (!this.settings.adminId) this.settings.adminId = 'A101';
    if (!this.settings.schoolName) this.settings.schoolName = 'SMK Negeri 1';

    this.saveToStorage();
  }

  saveToStorage() {
    localStorage.setItem('kas_settings', JSON.stringify(this.settings));
    localStorage.setItem('kas_students', JSON.stringify(this.students));
    localStorage.setItem('kas_payments', JSON.stringify(this.payments));
    localStorage.setItem('kas_expenses', JSON.stringify(this.expenses));
  }

  // ================= SESSION & AUTHENTICATION =================
  checkSession() {
    const sessionStr = localStorage.getItem('kasflow_session');
    if (sessionStr) {
      try {
        const session = JSON.parse(sessionStr);
        if (session && (session.role === 'admin' || session.role === 'siswa')) {
          this.currentUser = session;
          this.showPortalByRole(session.role);
          return;
        }
      } catch (err) {
        localStorage.removeItem('kasflow_session');
      }
    }
    // No valid session, show login
    this.showLoginScreen();
  }

  showLoginScreen() {
    this.currentUser = null;
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('student-portal').classList.add('hidden');
    document.getElementById('admin-portal').classList.add('hidden');

    // Selalu tampilkan role chooser saat kembali ke login
    const chooser = document.getElementById('login-role-chooser');
    const formSiswa = document.getElementById('login-form-siswa');
    const formAdmin = document.getElementById('login-form-admin');
    const formSignin = document.getElementById('login-form-signin');

    if (chooser) chooser.classList.remove('hidden');
    if (formSiswa) formSiswa.classList.add('hidden');
    if (formAdmin) formAdmin.classList.add('hidden');
    if (formSignin) formSignin.classList.add('hidden');

    const isRegistered = localStorage.getItem('kasflow_registered') === 'true';
    if (!isRegistered) {
      // Pertama kali: langsung tampilkan Sign In
      if (typeof showLoginForm === 'function') {
        setTimeout(() => showLoginForm('signin'), 50);
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  showPortalByRole(role) {
    document.getElementById('login-screen').classList.add('hidden');

    if (role === 'siswa') {
      document.getElementById('student-portal').classList.remove('hidden');
      document.getElementById('admin-portal').classList.add('hidden');
      this.renderStudentPortal();
    } else if (role === 'admin') {
      document.getElementById('admin-portal').classList.remove('hidden');
      document.getElementById('student-portal').classList.add('hidden');
      this.renderAll();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ================= THEME MANAGEMENT =================
  setupTheme() {
    const savedTheme = localStorage.getItem('kas_theme');
    const systemPrefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = savedTheme === 'dark' || (!savedTheme && systemPrefersDark);

    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }

    this.updateThemeIcons();
  }

  toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    document.documentElement.classList.toggle('light', !isDark);
    localStorage.setItem('kas_theme', isDark ? 'dark' : 'light');
    this.updateThemeIcons();

    if (this.currentUser && this.currentUser.role === 'admin') {
      this.renderChart();
    }
    showToast(isDark ? 'Tema gelap diaktifkan' : 'Tema terang diaktifkan', 'info');
  }

  updateThemeIcons() {
    const isDark = document.documentElement.classList.contains('dark');
    const iconClass = isDark ? 'fa-solid fa-sun text-amber-400 text-base' : 'fa-solid fa-moon text-slate-600 text-base';
    
    const icons = ['theme-icon', 'theme-icon-login', 'theme-icon-student'];
    icons.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.className = iconClass;
    });
  }

  setupEventListeners() {
    const today = new Date().toISOString().split('T')[0];
    const inDate = document.getElementById('modal-in-date');
    const expDate = document.getElementById('modal-exp-date');
    if (inDate) inDate.value = today;
    if (expDate) expDate.value = today;

    const mobBtn = document.getElementById('mobile-menu-btn');
    if (mobBtn) {
      mobBtn.onclick = () => {
        const nav = document.getElementById('tab-nav');
        if (nav) nav.scrollIntoView({ behavior: 'smooth' });
      };
    }
  }

  // ================= CALCULATIONS =================
  getTotalIncome() {
    return this.payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  }

  getTotalExpense() {
    return this.expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  }

  getCurrentBalance() {
    return this.getTotalIncome() - this.getTotalExpense();
  }

  getStudentPayments(studentId, studentAbsen, studentClassId) {
    return this.payments.filter(p => {
      if (studentId && p.studentId === studentId) return true;
      if (studentClassId && p.class_id === studentClassId) return true;
      return false;
    });
  }

  hasStudentPaidMonth(studentId, monthName, studentClassId) {
    return this.payments.some(p => {
      const matchId = studentId && p.studentId === studentId;
      const matchClassId = studentClassId && p.class_id === studentClassId;
      return (matchId || matchClassId) && p.month === monthName;
    });
  }

  // ================= RENDER PORTAL SISWA (USER VIEW) =================
  renderStudentPortal() {
    if (!this.currentUser || this.currentUser.role !== 'siswa') return;
    const session = this.currentUser;
    const parsed = session.parsed || parseClassId(session.class_id);

    // Find student in DB or use session
    let student = this.students.find(s => s.class_id === session.class_id || Number(s.absen) === parsed?.absen);
    if (!student) {
      student = {
        id: session.studentId || 'std-temp-' + session.class_id,
        name: session.studentName || `Siswa Absen ${parsed?.absen || '-'}`,
        class_id: session.class_id,
        absen: parsed?.absen || 0,
        phone: ''
      };
    }

    // Header & Badges
    const schoolBadge = document.getElementById('portal-school-badge');
    const schoolName = session.school || this.settings.schoolName || 'Sekolah';
    const gradeMajor = session.classGrade || this.settings.classGrade || 'X TKJ';
    if (schoolBadge) schoolBadge.textContent = `${schoolName} • ${gradeMajor}`;

    const classIdBadge = document.getElementById('student-view-classid');
    if (classIdBadge) classIdBadge.textContent = session.class_id;

    const studentNameEl = document.getElementById('student-view-name');
    if (studentNameEl) studentNameEl.textContent = student.name;

    const classDetailsEl = document.getElementById('student-view-class-details');
    if (classDetailsEl && parsed) {
      if (parsed.type === 'standard') {
        classDetailsEl.innerHTML = `
          Kelas <strong>${gradeMajor}</strong> &bull; Identitas Kelas <strong>${parsed.identitasKelas}</strong> &bull; No. Absen <strong>${parsed.absenStr}</strong>
        `;
      } else {
        classDetailsEl.innerHTML = `
          <strong>Tingkat ${parsed.tingkat}</strong> &bull; Jurusan <strong>${parsed.jurusan}</strong> &bull; Kelas Urutan <strong>${parsed.urutanKelasStr}</strong> &bull; No. Absen <strong>${parsed.absenStr}</strong>
        `;
      }
    }

    const monthlyFee = Number(this.settings.monthlyFee) || 10000;
    const feeEl = document.getElementById('student-view-monthly-fee');
    if (feeEl) feeEl.textContent = `${formatRupiah(monthlyFee)} / bln`;

    // Calculate this student's payments
    const studentPayments = this.getStudentPayments(student.id, student.absen, student.class_id);
    const totalPaid = studentPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const paidMonthsCount = studentPayments.length;

    // Arrears calculation (Target: 4 months Jul-Okt for this semester, or based on fees)
    const targetMonths = ['Juli', 'Agustus', 'September', 'Oktober'];
    let unpaidMonthsCount = 0;
    const unpaidMonthsList = [];

    targetMonths.forEach(m => {
      if (!this.hasStudentPaidMonth(student.id, m, student.class_id)) {
        unpaidMonthsCount++;
        unpaidMonthsList.push(m);
      }
    });

    const totalArrears = unpaidMonthsCount * monthlyFee;

    // Metric Badges
    const paidStatEl = document.getElementById('student-stat-paid');
    if (paidStatEl) paidStatEl.textContent = formatRupiah(totalPaid);

    const paidCountEl = document.getElementById('student-stat-paid-count');
    if (paidCountEl) paidCountEl.textContent = `${paidMonthsCount} bulan telah lunas`;

    const arrearsStatEl = document.getElementById('student-stat-arrears');
    if (arrearsStatEl) arrearsStatEl.textContent = formatRupiah(totalArrears);

    const arrearsCountEl = document.getElementById('student-stat-arrears-count');
    if (arrearsCountEl) arrearsCountEl.textContent = unpaidMonthsCount > 0 ? `${unpaidMonthsCount} bulan belum bayar` : 'Tidak ada tunggakan';

    const statusBadge = document.getElementById('student-stat-status-badge');
    const statusDesc = document.getElementById('student-stat-status-desc');
    if (statusBadge && statusDesc) {
      if (unpaidMonthsCount === 0) {
        statusBadge.innerHTML = `<span class="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"><i class="fa-solid fa-circle-check"></i> LUNAS</span>`;
        statusDesc.textContent = 'Semua iuran kas Anda hingga bulan ini telah lunas.';
      } else {
        statusBadge.innerHTML = `<span class="px-3 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"><i class="fa-solid fa-circle-exclamation"></i> BELUM LUNAS</span>`;
        statusDesc.textContent = `Terdapat tunggakan pada bulan: ${unpaidMonthsList.join(', ')}.`;
      }
    }

    // Render 12-Month Checklist Grid
    const monthsGrid = document.getElementById('student-months-grid');
    if (monthsGrid) {
      monthsGrid.innerHTML = MONTH_NAMES.map(month => {
        const isPaid = this.hasStudentPaidMonth(student.id, month, student.class_id);
        const pRecord = studentPayments.find(p => p.month === month);

        return `
          <div class="p-3.5 rounded-2xl border text-center transition-all ${
            isPaid 
              ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-300'
              : 'bg-slate-50 dark:bg-slate-700/40 border-slate-200 dark:border-slate-600/50 text-slate-700 dark:text-slate-300'
          }">
            <div class="text-xs font-bold">${month}</div>
            <div class="my-1.5 flex items-center justify-center">
              ${isPaid 
                ? '<div class="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center text-sm shadow-sm"><i class="fa-solid fa-check"></i></div>'
                : '<div class="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-600 text-slate-400 dark:text-slate-300 flex items-center justify-center text-sm"><i class="fa-solid fa-xmark"></i></div>'
              }
            </div>
            <div class="text-[10px] font-semibold ${isPaid ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-400'}">
              ${isPaid ? `Lunas (${formatRupiah(pRecord?.amount || monthlyFee)})` : 'Belum Bayar'}
            </div>
          </div>
        `;
      }).join('');
    }

    // Render Personal Payment History Table
    const historyTbody = document.getElementById('student-history-tbody');
    if (historyTbody) {
      if (studentPayments.length === 0) {
        historyTbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Belum ada riwayat pembayaran yang tercatat untuk akun Anda.</td></tr>`;
      } else {
        studentPayments.sort((a, b) => new Date(b.date) - new Date(a.date));
        historyTbody.innerHTML = studentPayments.map((p, idx) => `
          <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
            <td class="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">${formatDateIndo(p.date)}</td>
            <td class="px-3 py-2.5 font-bold text-slate-800 dark:text-slate-100">${p.month}</td>
            <td class="px-3 py-2.5 text-slate-600 dark:text-slate-400">${p.method || 'Tunai'}</td>
            <td class="px-3 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">${formatRupiah(p.amount)}</td>
            <td class="px-3 py-2.5 text-slate-500 dark:text-slate-400 text-[11px]">${escapeHtml(p.notes || '-')}</td>
          </tr>
        `).join('');
      }
    }

    // Render Student Online Payment Info (QRIS & Bank Accounts)
    const qrisTitle = document.getElementById('student-qris-title');
    if (qrisTitle) qrisTitle.textContent = `QRIS ${session.school || this.settings.orgName || 'KASFLOW'}`.toUpperCase();

    const qrisImg = document.getElementById('student-qris-image');
    if (qrisImg) qrisImg.src = this.settings.qrisImage || DEFAULT_SETTINGS.qrisImage;

    const accContainer = document.getElementById('student-accounts-list');
    if (accContainer) {
      const accounts = this.settings.accounts || [];
      if (accounts.length === 0) {
        accContainer.innerHTML = '<p class="text-xs text-slate-400">Belum ada nomor rekening bank.</p>';
      } else {
        accContainer.innerHTML = accounts.map(acc => `
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-600/50 flex items-center justify-between text-xs">
            <div>
              <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(acc.bank)}</div>
              <div class="font-mono font-bold text-amber-700 dark:text-amber-400">${escapeHtml(acc.number)}</div>
              <div class="text-[10px] text-slate-500">a/n ${escapeHtml(acc.name)}</div>
            </div>
            <button onclick="app.copyToClipboard('${acc.number}', '${escapeHtml(acc.bank)}')" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-amber-50 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-[11px] font-bold shadow-sm">
              <i class="fa-regular fa-copy"></i> Salin
            </button>
          </div>
        `).join('');
      }
    }
  }

  // ================= RENDER ADMIN DASHBOARD =================
  renderAll() {
    this.updateHeaderAndSettingsView();
    this.renderDashboard();
    this.renderMatriksTable();
    this.renderPemasukanTable();
    this.renderPengeluaranTable();
    this.renderSiswaTable();
    this.renderOnlinePaymentPage();
    this.renderRekapBulananTable();
    this.renderSettingsInputs();
  }

  updateHeaderAndSettingsView() {
    const org = this.settings.orgName || 'Organisasi / Kelas';
    const fee = this.settings.monthlyFee || 10000;
    const balance = this.getCurrentBalance();

    const badge = document.getElementById('header-org-badge');
    if (badge) badge.textContent = `${this.settings.schoolName || ''} - ${org}`;

    const quickBal = document.getElementById('quick-balance-display');
    if (quickBal) quickBal.textContent = formatRupiah(balance);

    const bannerTitle = document.getElementById('dash-welcome-title');
    if (bannerTitle) bannerTitle.textContent = `KasFlow ${org}`;

    const bannerYear = document.getElementById('dash-banner-year');
    if (bannerYear) bannerYear.textContent = this.settings.period || '2026/2027';

    const nominalInfo = document.getElementById('dash-nominal-info');
    if (nominalInfo) nominalInfo.textContent = `${formatRupiah(fee)} / bulan`;

    const matFeeBadge = document.getElementById('matriks-nominal-badge');
    if (matFeeBadge) matFeeBadge.textContent = `${formatRupiah(fee)}`;

    this.populateStudentSelects();
  }

  populateStudentSelects() {
    const studentSelect = document.getElementById('modal-in-student');
    const waStudentSelect = document.getElementById('wa-confirm-student');

    if (!studentSelect && !waStudentSelect) return;

    if (this.students.length === 0) {
      const emptyOption = '<option value="">(Belum ada siswa terdaftar - tambah siswa terlebih dahulu)</option>';
      if (studentSelect) studentSelect.innerHTML = emptyOption;
      if (waStudentSelect) waStudentSelect.innerHTML = emptyOption;
    } else {
      let optionsHtml = '<option value="">-- Pilih Nama Siswa --</option>';
      this.students.forEach(s => {
        optionsHtml += `<option value="${s.id}">${s.absen ? `[Absen ${s.absen}] ` : ''}${s.name} (${s.class_id || '-'})</option>`;
      });

      if (studentSelect) studentSelect.innerHTML = optionsHtml;
      if (waStudentSelect) waStudentSelect.innerHTML = optionsHtml;
    }

    const feeInput = document.getElementById('modal-in-amount');
    if (feeInput) feeInput.value = this.settings.monthlyFee || 10000;
  }

  // ================= 1. DASHBOARD ADMIN =================
  renderDashboard() {
    const totalIn = this.getTotalIncome();
    const totalOut = this.getTotalExpense();
    const balance = this.getCurrentBalance();

    const statSaldo = document.getElementById('stat-saldo');
    if (statSaldo) statSaldo.textContent = formatRupiah(balance);

    const statMasuk = document.getElementById('stat-masuk');
    if (statMasuk) statMasuk.textContent = formatRupiah(totalIn);

    const statMasukCount = document.getElementById('stat-masuk-count');
    if (statMasukCount) statMasukCount.textContent = `${this.payments.length} transaksi pembayaran`;

    const statKeluar = document.getElementById('stat-keluar');
    if (statKeluar) statKeluar.textContent = formatRupiah(totalOut);

    const statKeluarCount = document.getElementById('stat-keluar-count');
    if (statKeluarCount) statKeluarCount.textContent = `${this.expenses.length} transaksi belanja`;

    const currentMonth = 'Oktober';
    const monthEl = document.getElementById('current-month-name');
    if (monthEl) monthEl.textContent = currentMonth;

    const totalStudents = this.students.length;
    let pct = 0;
    let paidStudents = 0;

    if (totalStudents > 0) {
      paidStudents = this.students.filter(s => this.hasStudentPaidMonth(s.id, currentMonth, s.class_id)).length;
      pct = Math.round((paidStudents / totalStudents) * 100);
    }

    const statPct = document.getElementById('stat-current-pct');
    if (statPct) statPct.textContent = `${pct}%`;

    const statRatio = document.getElementById('stat-current-ratio');
    if (statRatio) {
      statRatio.textContent = totalStudents > 0 
        ? `${paidStudents}/${totalStudents} Siswa Lunas`
        : `0 Siswa Terdaftar`;
    }

    const statBar = document.getElementById('stat-current-bar');
    if (statBar) statBar.style.width = `${pct}%`;

    const unpaidText = document.getElementById('dash-unpaid-reminder-text');
    if (unpaidText) {
      if (totalStudents === 0) {
        unpaidText.textContent = 'Belum ada siswa terdaftar. Tambahkan siswa di tab Data Siswa untuk memulai.';
      } else {
        const unpaidCount = totalStudents - paidStudents;
        unpaidText.textContent = unpaidCount > 0 
          ? `Ada ${unpaidCount} siswa yang belum membayar kas bulan ${currentMonth}.`
          : `Luar biasa! Semua siswa telah lunas membayar kas bulan ${currentMonth}! 🎉`;
      }
    }

    this.renderRecentTransactions();
    this.renderChart();
  }

  renderRecentTransactions() {
    const tbody = document.getElementById('dash-recent-transactions-tbody');
    if (!tbody) return;

    const combined = [
      ...this.payments.map(p => ({
        id: p.id,
        type: 'in',
        date: p.date,
        title: p.studentName,
        detail: `Kas ${p.month}`,
        method: p.method,
        amount: p.amount
      })),
      ...this.expenses.map(e => ({
        id: e.id,
        type: 'out',
        date: e.date,
        title: e.title,
        detail: e.category,
        method: 'Tunai',
        amount: e.amount
      }))
    ];

    combined.sort((a, b) => new Date(b.date) - new Date(a.date));
    const recents = combined.slice(0, 6);

    if (recents.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Belum ada aktivitas transaksi kas.</td></tr>`;
      return;
    }

    tbody.innerHTML = recents.map(item => `
      <tr class="hover:bg-amber-50/40 dark:hover:bg-slate-800/50 transition-colors">
        <td class="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">${formatDateIndo(item.date)}</td>
        <td class="px-4 py-3 whitespace-nowrap">
          ${item.type === 'in' 
            ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"><i class="fa-solid fa-arrow-down-left text-[9px]"></i> Masuk</span>'
            : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400"><i class="fa-solid fa-arrow-up-right text-[9px]"></i> Keluar</span>'
          }
        </td>
        <td class="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">${escapeHtml(item.title)}</td>
        <td class="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs">${escapeHtml(item.detail)}</td>
        <td class="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">${item.method || '-'}</td>
        <td class="px-4 py-3 text-right font-bold whitespace-nowrap ${item.type === 'in' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}">
          ${item.type === 'in' ? '+' : '-'}${formatRupiah(item.amount)}
        </td>
      </tr>
    `).join('');
  }

  renderChart() {
    const canvas = document.getElementById('cashflowChart');
    if (!canvas) return;

    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.05)';

    const incomeData = MONTH_NAMES.map(m => {
      return this.payments
        .filter(p => p.month === m)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    });

    const expenseData = MONTH_NAMES.map((m, idx) => {
      return this.expenses
        .filter(e => e.date && new Date(e.date).getMonth() === idx)
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    });

    if (this.chartInstance) {
      this.chartInstance.destroy();
    }

    const ctx = canvas.getContext('2d');
    this.chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: MONTH_SHORT,
        datasets: [
          {
            label: 'Kas Masuk (Rp)',
            data: incomeData,
            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.85)' : '#f59e0b',
            borderRadius: 6,
            maxBarThickness: 22
          },
          {
            label: 'Pengeluaran (Rp)',
            data: expenseData,
            backgroundColor: isDark ? 'rgba(244, 63, 94, 0.85)' : '#f43f5e',
            borderRadius: 6,
            maxBarThickness: 22
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11, weight: 600 }
            }
          },
          tooltip: {
            callbacks: {
              label: (context) => `${context.dataset.label}: ${formatRupiah(context.raw)}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 10 },
              callback: (val) => val >= 1000 ? `${val / 1000}k` : val
            }
          }
        }
      }
    });
  }

  // ================= 2. MATRIKS KAS SISWA BULANAN =================
  renderMatriksTable() {
    const tbody = document.getElementById('matriks-tbody');
    const tfoot = document.getElementById('matriks-tfoot');
    if (!tbody) return;

    if (this.students.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="17" class="px-4 py-12 text-center">
            <div class="max-w-sm mx-auto space-y-3">
              <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl font-bold">
                <i class="fa-solid fa-users"></i>
              </div>
              <h4 class="font-bold text-slate-800 dark:text-slate-100">Belum Ada Data Siswa Terdaftar</h4>
              <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tambahkan siswa terlebih dahulu di menu Data Siswa agar tabel matriks kas dapat ditampilkan.
              </p>
              <div class="flex items-center justify-center gap-2 pt-2">
                <button onclick="openModal('modal-tambah-siswa')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm">
                  + Tambah Siswa
                </button>
                <button onclick="openModal('modal-import-siswa')" class="px-3.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-200 font-semibold text-xs">
                  Salin-Tempel Massal
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
      if (tfoot) tfoot.innerHTML = '';
      return;
    }

    const searchTerm = (document.getElementById('matriks-search')?.value || '').toLowerCase();
    const fee = Number(this.settings.monthlyFee) || 10000;

    const filteredStudents = this.students.filter(s => 
      s.name.toLowerCase().includes(searchTerm) || 
      (s.class_id && s.class_id.toLowerCase().includes(searchTerm)) ||
      (s.absen && s.absen.toString().includes(searchTerm))
    );

    if (filteredStudents.length === 0) {
      tbody.innerHTML = `<tr><td colspan="17" class="px-4 py-8 text-center text-slate-400">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(searchTerm)}".</td></tr>`;
      if (tfoot) tfoot.innerHTML = '';
      return;
    }

    const monthlyTotals = new Array(12).fill(0);

    tbody.innerHTML = filteredStudents.map((student, idx) => {
      const studentPayments = this.getStudentPayments(student.id, student.absen, student.class_id);
      let totalPaid = 0;

      const cells = MONTH_NAMES.map((month, mIdx) => {
        const payment = studentPayments.find(p => p.month === month);
        if (payment) {
          totalPaid += Number(payment.amount) || fee;
          monthlyTotals[mIdx] += Number(payment.amount) || fee;
          return `
            <td class="px-1 py-2 text-center">
              <button onclick="app.handleMatrixPaymentClick('${student.id}', '${month}', true)" title="Lunas (${formatRupiah(payment.amount)}) - Klik untuk batal" class="w-6 h-6 mx-auto rounded-md bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-xs transition-colors">
                <i class="fa-solid fa-check"></i>
              </button>
            </td>
          `;
        } else {
          return `
            <td class="px-1 py-2 text-center">
              <button onclick="app.handleMatrixPaymentClick('${student.id}', '${month}', false)" title="Belum Bayar - Klik untuk lunasi langsung!" class="w-6 h-6 mx-auto rounded-md bg-rose-50 hover:bg-amber-100 dark:bg-rose-950/30 dark:hover:bg-amber-900/40 text-rose-400 hover:text-amber-600 dark:text-rose-500 dark:hover:text-amber-400 flex items-center justify-center font-bold text-xs transition-colors">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </td>
          `;
        }
      }).join('');

      const targetMonthsCount = 4;
      const expectedAmount = targetMonthsCount * fee;
      const tunggakan = Math.max(0, expectedAmount - totalPaid);

      return `
        <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
          <td class="px-3 py-2.5 text-center font-mono text-slate-500 dark:text-slate-400 sticky left-0 bg-white dark:bg-slate-800">${student.absen || idx + 1}</td>
          <td class="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-100 sticky left-12 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
            <div>${escapeHtml(student.name)}</div>
            <div class="text-[10px] text-amber-700 dark:text-amber-400 font-mono">${escapeHtml(student.class_id || '-')}</div>
          </td>
          ${cells}
          <td class="px-3 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400 border-l border-slate-200 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/20 whitespace-nowrap">
            ${formatRupiah(totalPaid)}
          </td>
          <td class="px-3 py-2.5 text-right font-bold ${tunggakan > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'} bg-rose-50/50 dark:bg-rose-950/20 whitespace-nowrap">
            ${formatRupiah(tunggakan)}
          </td>
          <td class="px-3 py-2.5 text-center whitespace-nowrap">
            <button onclick="app.sendStudentWAReminder('${student.id}')" title="Kirim Pengingat Kas via WA" class="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs transition-colors">
              <i class="fa-brands fa-whatsapp text-sm"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (tfoot) {
      const allTotalPaid = monthlyTotals.reduce((a, b) => a + b, 0);
      tfoot.innerHTML = `
        <tr>
          <td colspan="2" class="px-4 py-3 text-right uppercase tracking-wider sticky left-0 bg-amber-50 dark:bg-slate-700 z-20">Total Terkumpul:</td>
          ${monthlyTotals.map(tot => `
            <td class="px-1 py-3 text-center text-[10px] font-bold text-slate-700 dark:text-slate-200">
              ${tot > 0 ? (tot >= 1000 ? `${tot / 1000}k` : tot) : '-'}
            </td>
          `).join('')}
          <td class="px-3 py-3 text-right text-emerald-700 dark:text-emerald-300 font-black">${formatRupiah(allTotalPaid)}</td>
          <td colspan="2" class="px-3 py-3 text-center text-slate-500 text-[11px]">-</td>
        </tr>
      `;
    }
  }

  handleMatrixPaymentClick(studentId, monthName, isCurrentlyPaid) {
    const student = this.students.find(s => s.id === studentId);
    if (!student) return;

    if (isCurrentlyPaid) {
      if (confirm(`Hapus catatan pembayaran kas bulan ${monthName} untuk ${student.name}?`)) {
        this.payments = this.payments.filter(p => !(p.studentId === studentId && p.month === monthName));
        this.saveToStorage();
        this.renderAll();
        showToast(`Pembayaran ${student.name} bulan ${monthName} dihapus`, 'info');
      }
    } else {
      const fee = Number(this.settings.monthlyFee) || 10000;
      const today = new Date().toISOString().split('T')[0];

      const newPayment = {
        id: 'pay-' + Date.now(),
        studentId: student.id,
        studentName: student.name,
        class_id: student.class_id || '',
        month: monthName,
        amount: fee,
        date: today,
        method: 'Tunai',
        notes: 'Dilunasi via Matriks'
      };

      this.payments.push(newPayment);
      this.saveToStorage();
      this.renderAll();

      if (typeof confetti === 'function') {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
      }

      showToast(`Sukses! ${student.name} lunas kas bulan ${monthName} (${formatRupiah(fee)})`, 'success');
    }
  }

  sendStudentWAReminder(studentId) {
    const student = this.students.find(s => s.id === studentId);
    if (!student) return;

    const fee = Number(this.settings.monthlyFee) || 10000;
    const unpaidMonths = MONTH_NAMES.slice(6, 10).filter(m => !this.hasStudentPaidMonth(student.id, m, student.class_id));
    const totalTunggakan = unpaidMonths.length * fee;

    const message = `Halo ${student.name} (${student.class_id || ''}), mengingatkan dari Bendahara ${this.settings.orgName} (${this.settings.schoolName || ''}).\n\n` +
      `Catatan iuran kas Anda:\n` +
      `- Bulan yang belum terbayar: ${unpaidMonths.length > 0 ? unpaidMonths.join(', ') : 'Tidak ada'}\n` +
      `- Total tunggakan: ${formatRupiah(totalTunggakan)}\n\n` +
      `Silakan lakukan pembayaran via tunai atau transfer ${this.settings.accounts?.[0]?.bank || 'Bank'}: ${this.settings.accounts?.[0]?.number || ''} a/n ${this.settings.accounts?.[0]?.name || ''}.\n\n` +
      `Terima kasih! 🙏`;

    const cleanPhone = (student.phone || '').replace(/[^0-9]/g, '');
    let targetPhone = cleanPhone;
    if (targetPhone.startsWith('0')) {
      targetPhone = '62' + targetPhone.slice(1);
    }

    const waUrl = targetPhone 
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(waUrl, '_blank');
  }

  // ================= 3. KAS MASUK (PEMASUKAN) =================
  renderPemasukanTable() {
    const tbody = document.getElementById('pemasukan-tbody');
    if (!tbody) return;

    const search = (document.getElementById('filter-masuk-search')?.value || '').toLowerCase();
    const monthFilter = document.getElementById('filter-masuk-month')?.value || '';
    const methodFilter = document.getElementById('filter-masuk-method')?.value || '';

    let filtered = this.payments.filter(p => {
      const matchSearch = p.studentName.toLowerCase().includes(search) || 
                          (p.class_id && p.class_id.toLowerCase().includes(search)) ||
                          (p.notes && p.notes.toLowerCase().includes(search));
      const matchMonth = !monthFilter || p.month === monthFilter;
      const matchMethod = !methodFilter || p.method === methodFilter;
      return matchSearch && matchMonth && matchMethod;
    });

    filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalFilter = filtered.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const filterTotalEl = document.getElementById('filter-masuk-total');
    if (filterTotalEl) filterTotalEl.textContent = formatRupiah(totalFilter);

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Belum ada catatan kas masuk.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((p, idx) => `
      <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">${idx + 1}</td>
        <td class="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap text-xs">${formatDateIndo(p.date)}</td>
        <td class="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">
          <div>${escapeHtml(p.studentName)}</div>
          <div class="text-[10px] text-amber-700 dark:text-amber-400 font-mono">${escapeHtml(p.class_id || '-')}</div>
        </td>
        <td class="px-4 py-3 text-xs">
          <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 font-semibold border border-amber-300/60 dark:border-amber-800/40">
            Kas ${p.month}
          </span>
        </td>
        <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">${p.method || 'Tunai'}</td>
        <td class="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">${escapeHtml(p.notes || '-')}</td>
        <td class="px-4 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">${formatRupiah(p.amount)}</td>
        <td class="px-4 py-3 text-center whitespace-nowrap">
          <button onclick="app.deletePemasukan('${p.id}')" title="Hapus transaksi ini" class="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `).join('');
  }

  deletePemasukan(id) {
    const item = this.payments.find(p => p.id === id);
    if (!item) return;

    if (confirm(`Hapus catatan kas masuk dari ${item.studentName} (${formatRupiah(item.amount)})?`)) {
      this.payments = this.payments.filter(p => p.id !== id);
      this.saveToStorage();
      this.renderAll();
      showToast('Transaksi kas masuk berhasil dihapus', 'info');
    }
  }

  // ================= 4. PENGELUARAN KAS =================
  renderPengeluaranTable() {
    const tbody = document.getElementById('pengeluaran-tbody');
    if (!tbody) return;

    const search = (document.getElementById('filter-exp-search')?.value || '').toLowerCase();
    const catFilter = document.getElementById('filter-exp-cat')?.value || '';

    let filtered = this.expenses.filter(e => {
      const matchSearch = e.title.toLowerCase().includes(search) || 
                          (e.notes && e.notes.toLowerCase().includes(search)) ||
                          (e.recipient && e.recipient.toLowerCase().includes(search));
      const matchCat = !catFilter || e.category === catFilter;
      return matchSearch && matchCat;
    });

    filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalFilter = filtered.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const filterExpTotal = document.getElementById('filter-exp-total');
    if (filterExpTotal) filterExpTotal.textContent = formatRupiah(totalFilter);

    const currentMonthIdx = new Date().getMonth();
    const thisMonthExp = this.expenses
      .filter(e => e.date && new Date(e.date).getMonth() === currentMonthIdx)
      .reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const mExpEl = document.getElementById('exp-month-total');
    if (mExpEl) mExpEl.textContent = formatRupiah(thisMonthExp);

    const allExpEl = document.getElementById('exp-all-total');
    if (allExpEl) allExpEl.textContent = formatRupiah(this.getTotalExpense());

    const catCounts = {};
    this.expenses.forEach(e => {
      catCounts[e.category] = (catCounts[e.category] || 0) + Number(e.amount);
    });
    let topCat = '-';
    let maxVal = 0;
    for (const [k, v] of Object.entries(catCounts)) {
      if (v > maxVal) {
        maxVal = v;
        topCat = k;
      }
    }
    const topCatEl = document.getElementById('exp-top-category');
    if (topCatEl) topCatEl.textContent = topCat;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-8 text-center text-slate-400">Belum ada catatan pengeluaran kas.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((e, idx) => `
      <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
        <td class="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">${idx + 1}</td>
        <td class="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap text-xs">${formatDateIndo(e.date)}</td>
        <td class="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">${escapeHtml(e.title)}</td>
        <td class="px-4 py-3 text-xs">
          <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-600">
            ${escapeHtml(e.category)}
          </span>
        </td>
        <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
          <div>${escapeHtml(e.recipient || '-')}</div>
          ${e.notes ? `<div class="text-[11px] text-slate-400 italic">${escapeHtml(e.notes)}</div>` : ''}
        </td>
        <td class="px-4 py-3 text-right font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">${formatRupiah(e.amount)}</td>
        <td class="px-4 py-3 text-center whitespace-nowrap">
          <button onclick="app.deletePengeluaran('${e.id}')" title="Hapus catatan ini" class="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `).join('');
  }

  deletePengeluaran(id) {
    const item = this.expenses.find(e => e.id === id);
    if (!item) return;

    if (confirm(`Hapus catatan pengeluaran "${item.title}" (${formatRupiah(item.amount)})?`)) {
      this.expenses = this.expenses.filter(e => e.id !== id);
      this.saveToStorage();
      this.renderAll();
      showToast('Catatan pengeluaran berhasil dihapus', 'info');
    }
  }

  // ================= 5. DATA SISWA =================
  renderSiswaTable() {
    const tbody = document.getElementById('siswa-tbody');
    if (!tbody) return;

    const countBadge = document.getElementById('siswa-count-badge');
    if (countBadge) countBadge.textContent = this.students.length;

    if (this.students.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="px-4 py-12 text-center">
            <div class="max-w-sm mx-auto space-y-3">
              <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl font-bold">
                <i class="fa-solid fa-user-plus"></i>
              </div>
              <h4 class="font-bold text-slate-800 dark:text-slate-100">Belum Ada Data Siswa</h4>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Tambahkan siswa untuk membuat Class ID sehingga siswa dapat login ke portal mereka.
              </p>
              <div class="flex items-center justify-center gap-2 pt-2">
                <button onclick="openModal('modal-tambah-siswa')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm">
                  + Tambah Siswa Baru
                </button>
                <button onclick="openModal('modal-import-siswa')" class="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-semibold text-xs border border-slate-300 dark:border-slate-600">
                  Salin-Tempel Massal
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    const search = (document.getElementById('siswa-search')?.value || '').toLowerCase();
    const filtered = this.students.filter(s => 
      s.name.toLowerCase().includes(search) || 
      (s.class_id && s.class_id.toLowerCase().includes(search)) ||
      (s.absen && s.absen.toString().includes(search)) ||
      (s.phone && s.phone.includes(search))
    );

    filtered.sort((a, b) => (Number(a.absen) || 999) - (Number(b.absen) || 999));

    const fee = Number(this.settings.monthlyFee) || 10000;
    const targetMonthsCount = 4;
    const expectedAmount = targetMonthsCount * fee;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-400">Tidak ada siswa yang cocok dengan pencarian "${escapeHtml(search)}".</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((s, idx) => {
      const studentPayments = this.getStudentPayments(s.id, s.absen, s.class_id);
      const totalPaid = studentPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      const tunggakan = Math.max(0, expectedAmount - totalPaid);

      return `
        <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
          <td class="px-4 py-3 text-center font-mono font-bold text-slate-500 dark:text-slate-400">${s.absen || idx + 1}</td>
          <td class="px-4 py-3 font-bold text-slate-800 dark:text-slate-100">${escapeHtml(s.name)}</td>
          <td class="px-4 py-3 font-mono font-bold text-amber-700 dark:text-amber-400 text-xs">
            ${escapeHtml(s.class_id || '-')}
          </td>
          <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
            ${s.gender === 'P' 
              ? '<span class="text-pink-600 dark:text-pink-400 font-semibold"><i class="fa-solid fa-venus"></i> Perempuan</span>'
              : '<span class="text-blue-600 dark:text-blue-400 font-semibold"><i class="fa-solid fa-mars"></i> Laki-laki</span>'
            }
          </td>
          <td class="px-4 py-3 text-slate-600 dark:text-slate-300 font-mono text-xs">
            ${s.phone ? `<a href="https://wa.me/${s.phone.replace(/[^0-9]/g, '')}" target="_blank" class="text-emerald-600 hover:underline flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> ${s.phone}</a>` : '-'}
          </td>
          <td class="px-4 py-3 text-center font-bold text-emerald-600 dark:text-emerald-400">${formatRupiah(totalPaid)}</td>
          <td class="px-4 py-3 text-center font-bold ${tunggakan > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}">${formatRupiah(tunggakan)}</td>
          <td class="px-4 py-3 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-2">
              <button onclick="app.editSiswa('${s.id}')" title="Edit Data Siswa" class="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button onclick="app.deleteSiswa('${s.id}')" title="Hapus Siswa" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  editSiswa(id) {
    const student = this.students.find(s => s.id === id);
    if (!student) return;

    const newName = prompt('Ubah Nama Lengkap Siswa:', student.name);
    if (!newName) return;

    const newAbsen = prompt('Ubah Nomor Absen:', student.absen || '');
    const newClassId = prompt('Ubah Class ID (8 digit, contoh: TK100301):', student.class_id || '');
    const newPhone = prompt('Ubah Nomor WhatsApp (opsional):', student.phone || '');

    student.name = newName.trim();
    if (newAbsen) student.absen = parseInt(newAbsen, 10);
    if (newClassId) student.class_id = newClassId.trim().toUpperCase();
    student.phone = (newPhone || '').trim();

    this.payments.forEach(p => {
      if (p.studentId === id) {
        p.studentName = student.name;
        p.class_id = student.class_id;
      }
    });

    this.saveToStorage();
    this.renderAll();
    showToast('Data siswa berhasil diperbarui', 'success');
  }

  deleteSiswa(id) {
    const student = this.students.find(s => s.id === id);
    if (!student) return;

    if (confirm(`Yakin ingin menghapus siswa "${student.name}" (${student.class_id || ''}) beserta riwayat pembayarannya?`)) {
      this.students = this.students.filter(s => s.id !== id);
      this.payments = this.payments.filter(p => p.studentId !== id);
      this.saveToStorage();
      this.renderAll();
      showToast(`Siswa ${student.name} telah dihapus`, 'info');
    }
  }

  // ================= 6. BAYAR ONLINE & QRIS =================
  renderOnlinePaymentPage() {
    const qrisPreview = document.getElementById('qris-image-preview');
    if (qrisPreview) {
      qrisPreview.src = this.settings.qrisImage || DEFAULT_SETTINGS.qrisImage;
    }

    const qrisTitle = document.getElementById('qris-display-title');
    if (qrisTitle) {
      qrisTitle.textContent = `QRIS ${this.settings.schoolName || this.settings.orgName || 'KASFLOW'}`.toUpperCase();
    }

    const qrisNominal = document.getElementById('qris-nominal-text');
    if (qrisNominal) {
      qrisNominal.textContent = `${formatRupiah(this.settings.monthlyFee || 10000)} / Bulan`;
    }

    const qrisAn = document.getElementById('qris-an-text');
    if (qrisAn) {
      qrisAn.textContent = (this.settings.treasurerName || 'BENDAHARA KASFLOW').toUpperCase();
    }

    const waNumBadge = document.getElementById('wa-bendahara-number-badge');
    if (waNumBadge) {
      waNumBadge.textContent = this.settings.treasurerPhone || 'Belum diisi';
    }

    const accContainer = document.getElementById('accounts-list-container');
    if (accContainer) {
      const accounts = this.settings.accounts || [];
      if (accounts.length === 0) {
        accContainer.innerHTML = '<p class="text-xs text-slate-400">Belum ada data rekening bank/e-wallet.</p>';
      } else {
        accContainer.innerHTML = accounts.map(acc => `
          <div class="p-3.5 rounded-2xl bg-amber-50/40 dark:bg-slate-700/40 border border-amber-200/60 dark:border-slate-600/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <i class="fa-solid fa-credit-card text-amber-500"></i>
                ${escapeHtml(acc.bank)}
              </div>
              <div class="text-sm font-mono font-black text-slate-900 dark:text-white mt-0.5 tracking-wider">
                ${escapeHtml(acc.number)}
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                a/n <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(acc.name)}</strong>
              </div>
            </div>
            <div>
              <button onclick="app.copyToClipboard('${acc.number}', '${escapeHtml(acc.bank)}')" class="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 border border-amber-200 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95">
                <i class="fa-regular fa-copy"></i> Salin Nomor
              </button>
            </div>
          </div>
        `).join('');
      }
    }
  }

  copyToClipboard(text, bankName) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Nomor ${bankName} (${text}) berhasil disalin!`, 'success');
    }).catch(() => {
      prompt('Salin nomor rekening secara manual:', text);
    });
  }

  // ================= 7. LAPORAN & CETAK =================
  renderRekapBulananTable() {
    const tbody = document.getElementById('rekap-bulanan-tbody');
    const tfoot = document.getElementById('rekap-bulanan-tfoot');
    if (!tbody) return;

    let grandIn = 0;
    let grandOut = 0;

    tbody.innerHTML = MONTH_NAMES.map((month, idx) => {
      const totalIn = this.payments
        .filter(p => p.month === month)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      const totalOut = this.expenses
        .filter(e => e.date && new Date(e.date).getMonth() === idx)
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

      const net = totalIn - totalOut;
      grandIn += totalIn;
      grandOut += totalOut;

      return `
        <tr class="hover:bg-amber-50/30 dark:hover:bg-slate-800/40 transition-colors">
          <td class="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-100">${month}</td>
          <td class="px-4 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">${formatRupiah(totalIn)}</td>
          <td class="px-4 py-2.5 text-right font-semibold text-rose-600 dark:text-rose-400">${formatRupiah(totalOut)}</td>
          <td class="px-4 py-2.5 text-right font-bold ${net >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}">
            ${net >= 0 ? '+' : ''}${formatRupiah(net)}
          </td>
          <td class="px-4 py-2.5 text-center text-xs">
            ${totalIn === 0 && totalOut === 0 
              ? '<span class="text-slate-400">-</span>'
              : net >= 0 
                ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-[10px]">Surplus</span>'
                : '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 font-bold text-[10px]">Defisit</span>'
            }
          </td>
        </tr>
      `;
    }).join('');

    const grandNet = grandIn - grandOut;

    if (tfoot) {
      tfoot.innerHTML = `
        <tr>
          <td class="px-4 py-3 uppercase tracking-wider">Total Akumulasi:</td>
          <td class="px-4 py-3 text-right text-emerald-700 dark:text-emerald-300 font-bold">${formatRupiah(grandIn)}</td>
          <td class="px-4 py-3 text-right text-rose-700 dark:text-rose-300 font-bold">${formatRupiah(grandOut)}</td>
          <td class="px-4 py-3 text-right text-amber-700 dark:text-amber-300 font-black">${formatRupiah(grandNet)}</td>
          <td class="px-4 py-3 text-center text-xs text-slate-500 font-semibold">Saldo Kas</td>
        </tr>
      `;
    }

    this.updatePrintPreview();
  }

  updatePrintPreview() {
    const org = this.settings.orgName || 'ORGANISASI KAS';
    const school = this.settings.schoolName || 'SEKOLAH';
    const totalIn = this.getTotalIncome();
    const totalOut = this.getTotalExpense();
    const balance = this.getCurrentBalance();

    const kopOrg = document.getElementById('kop-nama-organisasi');
    if (kopOrg) kopOrg.textContent = `${school} - ${org}`.toUpperCase();

    const kopDate = document.getElementById('kop-tgl-cetak');
    if (kopDate) kopDate.textContent = formatDateIndo(new Date().toISOString().split('T')[0]);

    const kopIn = document.getElementById('kop-total-masuk');
    if (kopIn) kopIn.textContent = formatRupiah(totalIn);

    const kopOut = document.getElementById('kop-total-keluar');
    if (kopOut) kopOut.textContent = formatRupiah(totalOut);

    const kopBal = document.getElementById('kop-total-saldo');
    if (kopBal) kopBal.textContent = formatRupiah(balance);

    const kopKetua = document.getElementById('kop-nama-ketua');
    if (kopKetua) kopKetua.textContent = this.settings.leaderName || 'Ketua Organisasi';

    const kopKetuaTitle = document.getElementById('kop-jabatan-ketua');
    if (kopKetuaTitle) kopKetuaTitle.textContent = this.settings.leaderTitle || 'Ketua';

    const kopBendahara = document.getElementById('kop-nama-bendahara');
    if (kopBendahara) kopBendahara.textContent = this.settings.treasurerName || 'Bendahara';

    const kopWA = document.getElementById('kop-wa-bendahara');
    if (kopWA) kopWA.textContent = this.settings.treasurerPhone || '-';

    const printOrg = document.getElementById('print-header-org');
    if (printOrg) printOrg.textContent = `KASFLOW - ${school} (${org})`.toUpperCase();
  }

  // ================= 8. PENGATURAN =================
  renderSettingsInputs() {
    const s = this.settings;
    if (document.getElementById('setting-school-name')) document.getElementById('setting-school-name').value = s.schoolName || '';
    if (document.getElementById('setting-grade-major')) document.getElementById('setting-grade-major').value = s.classGrade || 'X TKJ';
    if (document.getElementById('setting-class-letter')) document.getElementById('setting-class-letter').value = s.classLetter || 'A';
    if (document.getElementById('setting-admin-id')) document.getElementById('setting-admin-id').value = s.adminId || 'A101';
    if (document.getElementById('setting-org-name')) document.getElementById('setting-org-name').value = s.orgName || '';
    if (document.getElementById('setting-period')) document.getElementById('setting-period').value = s.period || '';
    if (document.getElementById('setting-fee')) document.getElementById('setting-fee').value = s.monthlyFee || 10000;
    if (document.getElementById('setting-treasurer-name')) document.getElementById('setting-treasurer-name').value = s.treasurerName || '';
    if (document.getElementById('setting-treasurer-wa')) document.getElementById('setting-treasurer-wa').value = s.treasurerPhone || '';
    if (document.getElementById('setting-leader-name')) document.getElementById('setting-leader-name').value = s.leaderName || '';
    if (document.getElementById('setting-leader-title')) document.getElementById('setting-leader-title').value = s.leaderTitle || '';
    if (document.getElementById('setting-admin-email')) document.getElementById('setting-admin-email').value = s.adminEmail || 'admin@kasflow.com';
    if (document.getElementById('setting-admin-password')) document.getElementById('setting-admin-password').value = s.adminPassword || 'admin123';

    const accList = document.getElementById('settings-accounts-list');
    if (accList) {
      const accounts = s.accounts || [];
      accList.innerHTML = accounts.map(acc => `
        <div class="flex items-center gap-2 p-2 bg-amber-50/40 dark:bg-slate-700/40 rounded-xl border border-amber-200/60 dark:border-slate-600/50 text-xs">
          <input type="text" value="${escapeHtml(acc.bank)}" placeholder="Nama Bank/E-Wallet" class="acc-bank flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
          <input type="text" value="${escapeHtml(acc.number)}" placeholder="No. Rekening" class="acc-number flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
          <input type="text" value="${escapeHtml(acc.name)}" placeholder="Atas Nama" class="acc-name flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
          <button onclick="removeAccountRow(this)" class="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      `).join('');
    }
  }
}

// ================= GLOBAL APP INSTANCE =================
const app = new KasApp();

// ================= AUTHENTICATION (LOGIN & SIGN IN) =================

// ================= NAVIGASI HALAMAN LOGIN ================= 

// Tampilkan form berdasarkan role yang dipilih
function showLoginForm(role) {
  const chooser = document.getElementById('login-role-chooser');
  const formSiswa = document.getElementById('login-form-siswa');
  const formAdmin = document.getElementById('login-form-admin');
  const formSignin = document.getElementById('login-form-signin');

  // Sembunyikan semua
  if (chooser) chooser.classList.add('hidden');
  if (formSiswa) formSiswa.classList.add('hidden');
  if (formAdmin) formAdmin.classList.add('hidden');
  if (formSignin) formSignin.classList.add('hidden');

  // Tampilkan yang sesuai
  if (role === 'siswa') {
    if (formSiswa) {
      formSiswa.classList.remove('hidden');
      // Pre-fill data yang sudah ada
      const schoolInput = document.getElementById('siswa-login-school');
      const gradeInput = document.getElementById('siswa-login-grade');
      if (schoolInput && !schoolInput.value) schoolInput.value = app.settings.schoolName || '';
      if (gradeInput && !gradeInput.value) gradeInput.value = app.settings.classGrade || '';
      // Hapus error
      hideSiswaError();
    }
  } else if (role === 'admin') {
    if (formAdmin) {
      formAdmin.classList.remove('hidden');
      // Pre-fill data yang sudah ada
      const schoolInput = document.getElementById('admin-login-school');
      const gradeInput = document.getElementById('admin-login-grade');
      const idInput = document.getElementById('admin-login-id');
      if (schoolInput && !schoolInput.value) schoolInput.value = app.settings.schoolName || '';
      if (gradeInput && !gradeInput.value) gradeInput.value = app.settings.classGrade || '';
      if (idInput && !idInput.value) idInput.value = app.settings.adminId || '';
      // Hapus error
      hideAdminError();
    }
  } else if (role === 'signin') {
    if (formSignin) {
      formSignin.classList.remove('hidden');
      updateSignInPreview();
    }
  }
}

// Kembali ke halaman pilih role
function backToRoleChooser() {
  const chooser = document.getElementById('login-role-chooser');
  const formSiswa = document.getElementById('login-form-siswa');
  const formAdmin = document.getElementById('login-form-admin');
  const formSignin = document.getElementById('login-form-signin');

  if (formSiswa) formSiswa.classList.add('hidden');
  if (formAdmin) formAdmin.classList.add('hidden');
  if (formSignin) formSignin.classList.add('hidden');
  if (chooser) chooser.classList.remove('hidden');
}

// Tampilkan/sembunyikan error siswa
function showSiswaError(msg) {
  const alert = document.getElementById('siswa-error-alert');
  const text = document.getElementById('siswa-error-text');
  if (alert) alert.classList.remove('hidden');
  if (text) text.textContent = msg || 'ID tidak ditemukan. Hubungi Admin/Bendahara untuk mendapatkan ID yang benar.';
}

function hideSiswaError() {
  const alert = document.getElementById('siswa-error-alert');
  if (alert) alert.classList.add('hidden');
}

// Tampilkan/sembunyikan error admin
function showAdminError(msg) {
  const alert = document.getElementById('admin-error-alert');
  const text = document.getElementById('admin-error-text');
  if (alert) alert.classList.remove('hidden');
  if (text) text.textContent = msg || 'ID Admin atau Password salah.';
}

function hideAdminError() {
  const alert = document.getElementById('admin-error-alert');
  if (alert) alert.classList.add('hidden');
}

// Toggle visibility password admin di form login admin
function toggleAdminPasswordVisibility() {
  const input = document.getElementById('admin-login-password');
  const eye = document.getElementById('admin-pass-eye');
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    if (eye) eye.className = 'fa-solid fa-eye-slash text-sm';
  } else {
    input.type = 'password';
    if (eye) eye.className = 'fa-solid fa-eye text-sm';
  }
}

// Handler login siswa BARU (form login-form-siswa)
function handleSiswaLogin(event) {
  event.preventDefault();
  hideSiswaError();

  const school = document.getElementById('siswa-login-school').value.trim();
  const grade = document.getElementById('siswa-login-grade').value.trim().toUpperCase();
  const name = document.getElementById('siswa-login-name').value.trim();
  const idRaw = document.getElementById('siswa-login-id').value.trim().toUpperCase();

  if (!school || !grade || !name || !idRaw) {
    showSiswaError('Harap isi semua field: Nama Sekolah, Tingkatan Kelas, Nama Lengkap, dan ID Siswa!');
    return;
  }

  // Parse ID dan pastikan bukan admin
  const parsed = parseClassId(idRaw);
  if (!parsed) {
    showSiswaError('Format ID tidak valid. ID Siswa berformat seperti A001 (huruf kelas + 0 + 2 digit absen). Hubungi Admin/Bendahara.');
    return;
  }

  if (parsed.isAdmin) {
    showSiswaError('ID ini adalah ID Admin, bukan ID Siswa. Gunakan form "Masuk sebagai Admin" jika Anda adalah admin/bendahara.');
    return;
  }

  // Cari siswa di database berdasarkan class_id
  let student = app.students.find(s => s.class_id === parsed.raw);
  
  // Jika tidak ditemukan, coba cari berdasarkan absen
  if (!student) {
    student = app.students.find(s => Number(s.absen) === parsed.absen);
  }

  // Jika masih tidak ditemukan, tampilkan error — ID tidak valid (belum dibuat admin)
  if (!student) {
    showSiswaError(`ID "${idRaw}" tidak terdaftar di sistem. Pastikan ID yang Anda masukkan sudah benar atau hubungi Admin/Bendahara untuk mendapatkan ID Anda.`);
    return;
  }

  // Update school & grade settings
  if (school) app.settings.schoolName = school;
  if (grade) app.settings.classGrade = grade;
  app.saveToStorage();

  const session = {
    role: 'siswa',
    school: school,
    classGrade: grade,
    class_id: student.class_id || parsed.raw,
    studentId: student.id,
    studentName: name || student.name,
    parsed: parsed
  };

  localStorage.setItem('kasflow_session', JSON.stringify(session));
  app.currentUser = session;
  app.showPortalByRole('siswa');

  showToast(`Selamat datang, ${name}! 👋`, 'success');
}

// Handler login admin BARU (form login-form-admin)
function handleAdminLogin(event) {
  event.preventDefault();
  hideAdminError();

  const school = document.getElementById('admin-login-school').value.trim();
  const grade = document.getElementById('admin-login-grade').value.trim().toUpperCase();
  const idRaw = document.getElementById('admin-login-id').value.trim().toUpperCase();
  const password = document.getElementById('admin-login-password').value;

  if (!school || !grade || !idRaw || !password) {
    showAdminError('Harap isi semua field: Nama Sekolah, Tingkatan Kelas, ID Admin, dan Password!');
    return;
  }

  const parsed = parseClassId(idRaw);
  if (!parsed) {
    showAdminError('Format ID Admin tidak valid. ID Admin berformat seperti A101 (huruf kelas + 1 + 2 digit absen).');
    return;
  }

  if (!parsed.isAdmin) {
    showAdminError('ID ini bukan ID Admin. ID Admin berformat seperti A101 (angka kedua harus 1). Gunakan form "Masuk sebagai Siswa" jika Anda adalah siswa.');
    return;
  }

  // Verifikasi ID Admin
  const storedAdminId = app.settings.adminId || 'A101';
  if (parsed.raw !== storedAdminId.toUpperCase()) {
    showAdminError(`ID Admin "${idRaw}" tidak sesuai dengan ID Admin yang terdaftar. Periksa kembali ID Anda atau hubungi pembuat sistem.`);
    return;
  }

  // Verifikasi password
  const expectedPass = app.settings.adminPassword || 'admin123';
  if (password !== expectedPass) {
    showAdminError('Password salah! Periksa kembali password Anda.');
    return;
  }

  // Update school & grade settings
  if (school) app.settings.schoolName = school;
  if (grade) {
    app.settings.classGrade = grade;
    if (parsed.identitasKelas) {
      app.settings.orgName = `${grade} ${parsed.identitasKelas}`;
    } else {
      app.settings.orgName = grade;
    }
  }
  app.saveToStorage();

  const session = {
    role: 'admin',
    school: school,
    classGrade: grade,
    class_id: parsed.raw,
    parsed: parsed
  };

  localStorage.setItem('kasflow_session', JSON.stringify(session));
  app.currentUser = session;
  app.showPortalByRole('admin');

  showToast(`Selamat datang kembali, Admin Bendahara (${parsed.raw})! 🏆`, 'success');
}

// 1. Tab Switcher: Login vs Sign In
function switchAuthTab(tab) {
  const btnLogin = document.getElementById('auth-tab-btn-login');
  const btnSignin = document.getElementById('auth-tab-btn-signin');
  const formLogin = document.getElementById('form-auth-login');
  const formSignin = document.getElementById('form-auth-signin');
  const infoText = document.getElementById('auth-info-text');

  if (!btnLogin || !btnSignin) return;

  if (tab === 'login') {
    btnLogin.className = 'flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-amber-500 text-slate-950 shadow-sm';
    btnSignin.className = 'flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    if (formLogin) formLogin.classList.remove('hidden');
    if (formSignin) formSignin.classList.add('hidden');
    if (infoText) {
      infoText.innerHTML = 'Masukkan <strong>Nama Sekolah</strong>, <strong>Tingkatan Kelas &amp; Jurusan (Huruf Kapital)</strong>, serta <strong>ID Anda (A001 / A101)</strong> untuk masuk.';
    }
  } else {
    btnSignin.className = 'flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-amber-500 text-slate-950 shadow-sm';
    btnLogin.className = 'flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    if (formSignin) formSignin.classList.remove('hidden');
    if (formLogin) formLogin.classList.add('hidden');
    if (infoText) {
      infoText.innerHTML = '<strong>Sign In hanya diperlukan saat pertama kali masuk ke website</strong> untuk registrasi kelas dan admin. Seterusnya cukup gunakan menu Login.';
    }
    updateSignInPreview();
  }
}

// 2. Real-time Sign In ID Preview (Admin ID e.g. A101)
function updateSignInPreview() {
  const letterInput = document.getElementById('signin-class-letter');
  const absenInput = document.getElementById('signin-admin-absen');
  const previewBadge = document.getElementById('signin-preview-admin-id');
  const explLetter = document.getElementById('signin-expl-letter');
  const explAbsen = document.getElementById('signin-expl-absen');

  const letter = (letterInput?.value || 'A').trim().toUpperCase() || 'A';
  const absenVal = parseInt(absenInput?.value, 10) || 1;
  const padAbsen = String(absenVal).padStart(2, '0');

  // Admin ID: Letter + '1' (admin indicator) + 2 digits absen
  const adminId = `${letter}1${padAbsen}`;

  if (previewBadge) previewBadge.textContent = adminId;
  if (explLetter) explLetter.textContent = letter;
  if (explAbsen) explAbsen.textContent = padAbsen;
}

// 3. Dynamic Live Decoder on ID Input
function handleUnifiedIdInput(input) {
  const val = input.value.trim().toUpperCase();
  input.value = val;

  const badgeEl = document.getElementById('prev-login-badge');
  const tagEl = document.getElementById('prev-login-tag');
  const detailEl = document.getElementById('prev-login-detail');
  const passContainer = document.getElementById('login-password-container');
  const btnText = document.getElementById('btn-login-text');

  if (!badgeEl || !tagEl || !detailEl) return;

  if (!val) {
    badgeEl.innerHTML = '<i class="fa-solid fa-circle-question text-amber-500"></i> Status ID: Masukkan ID';
    tagEl.textContent = 'Format 4 Karakter';
    tagEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300';
    detailEl.innerHTML = 'Ketik ID Anda. Contoh: <strong class="text-slate-900 dark:text-white font-mono">A001</strong> untuk Siswa (Absen 01) atau <strong class="text-amber-600 dark:text-amber-400 font-mono">A101</strong> untuk Admin Bendahara (Absen 01).';
    if (passContainer) passContainer.classList.add('hidden');
    if (btnText) btnText.textContent = 'Masuk ke Sistem Kas';
    return;
  }

  const parsed = parseClassId(val);
  if (parsed) {
    if (parsed.isAdmin) {
      // ADMIN DETECTED (A101)
      badgeEl.innerHTML = '<i class="fa-solid fa-shield-halved text-amber-500"></i> Status: ADMIN / BENDAHARA';
      tagEl.textContent = 'Akses Admin (Bendahara)';
      tagEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500 text-slate-950 shadow-sm';
      detailEl.innerHTML = `
        Terdeteksi: <strong>Kelas ${parsed.identitasKelas}</strong> &bull; 
        Angka <strong class="text-amber-600 dark:text-amber-400 font-mono">1</strong> (Tanda Admin) &bull; 
        No. Absen <strong class="font-mono text-slate-900 dark:text-white">${parsed.absenStr}</strong>
      `;
      if (passContainer) passContainer.classList.remove('hidden');
      if (btnText) btnText.textContent = 'Masuk Dashboard Admin';
    } else {
      // STUDENT DETECTED (A001)
      badgeEl.innerHTML = '<i class="fa-solid fa-user-graduate text-emerald-500"></i> Status: SISWA / ANGGOTA KAS';
      tagEl.textContent = 'Portal Siswa';
      tagEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
      detailEl.innerHTML = `
        Terdeteksi: <strong>Kelas ${parsed.identitasKelas}</strong> &bull; 
        Angka <strong class="text-emerald-600 dark:text-emerald-400 font-mono">0</strong> (Tanda Siswa) &bull; 
        No. Absen <strong class="font-mono text-slate-900 dark:text-white">${parsed.absenStr}</strong>
      `;
      if (passContainer) passContainer.classList.add('hidden');
      if (btnText) btnText.textContent = 'Masuk ke Portal Siswa';
    }
  } else {
    badgeEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-rose-500"></i> Format ID Belum Lengkap';
    tagEl.textContent = `${val.length}/4 Karakter`;
    tagEl.className = 'text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300';
    detailEl.innerHTML = 'Gunakan format 4 karakter: Huruf kelas (A) + Tanda role (1=Admin, 0=Siswa) + 2 angka absen (01), contoh: <strong>A001</strong> atau <strong>A101</strong>.';
    if (passContainer) passContainer.classList.add('hidden');
    if (btnText) btnText.textContent = 'Masuk ke Sistem Kas';
  }
}

// 4. Submit Sign In (Registrasi Kelas & Admin Pertama Kali)
function handleSignInSubmit(event) {
  event.preventDefault();
  const school = document.getElementById('signin-school').value.trim();
  const gradeMajor = document.getElementById('signin-grade-major').value.trim().toUpperCase();
  const classLetter = (document.getElementById('signin-class-letter').value.trim().toUpperCase() || 'A')[0];
  const adminAbsen = parseInt(document.getElementById('signin-admin-absen').value, 10) || 1;
  const adminName = document.getElementById('signin-admin-name').value.trim();
  const adminPassword = document.getElementById('signin-admin-password').value || 'admin123';

  if (!school || !gradeMajor || !classLetter || !adminName) {
    alert('Harap lengkapi semua data pendaftaran!');
    return;
  }

  // Generate Admin ID: letter + '1' + 2 digits absen (e.g. A101)
  const padAbsen = String(adminAbsen).padStart(2, '0');
  const adminId = `${classLetter}1${padAbsen}`;

  // Save Settings
  app.settings.schoolName = school;
  app.settings.classGrade = gradeMajor;
  app.settings.classLetter = classLetter;
  app.settings.orgName = `${gradeMajor} ${classLetter}`;
  app.settings.adminId = adminId;
  app.settings.treasurerName = adminName;
  app.settings.adminPassword = adminPassword;
  app.settings.classPrefix = `${classLetter}0`;

  // Seed sample students if student list is empty
  if (app.students.length === 0) {
    const sampleNames = ['Ahmad Rizky Pratama', 'Bella Safitri', 'Citra Lestari', 'Doni Saputra', 'Eka Rahmawati'];
    sampleNames.forEach((name, idx) => {
      const absNum = idx + 1;
      const pad = String(absNum).padStart(2, '0');
      app.students.push({
        id: 'std-' + Date.now() + '-' + absNum,
        absen: absNum,
        class_id: `${classLetter}0${pad}`,
        name: name,
        gender: absNum % 2 === 1 ? 'L' : 'P',
        phone: ''
      });
    });
  }

  // Mark as registered
  localStorage.setItem('kasflow_registered', 'true');
  app.saveToStorage();

  // Create session for admin
  const parsed = parseClassId(adminId);
  const session = {
    role: 'admin',
    school: school,
    classGrade: gradeMajor,
    class_id: adminId,
    name: adminName,
    parsed: parsed
  };

  localStorage.setItem('kasflow_session', JSON.stringify(session));
  app.currentUser = session;
  app.showPortalByRole('admin');

  if (typeof confetti === 'function') {
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
  }

  showToast(`Sign In Berhasil! Akun Admin Anda: ${adminId}`, 'success');
}

// 5. Submit Unified Login (Admin / Siswa Seterusnya)
function handleUnifiedLogin(event) {
  event.preventDefault();
  const school = document.getElementById('login-school').value.trim();
  const gradeMajor = document.getElementById('login-grade-major').value.trim().toUpperCase();
  const idRaw = document.getElementById('login-id').value.trim().toUpperCase();
  const passwordInput = document.getElementById('login-admin-password-input')?.value;

  if (!school || !gradeMajor || !idRaw) {
    alert('Harap isi Nama Sekolah, Tingkatan Kelas & Jurusan (Huruf Kapital), dan ID Anda!');
    return;
  }

  const parsed = parseClassId(idRaw);
  if (!parsed) {
    alert('Format ID tidak valid!\n- Untuk Siswa: ID seperti A001 (Huruf pertama identitas kelas, angka 0 tanda siswa, 2 angka terakhir no absen).\n- Untuk Admin: ID seperti A101 (Huruf pertama identitas kelas, angka 1 tanda admin, 2 angka terakhir no absen).');
    return;
  }

  // Update school & class grade in settings
  if (school) app.settings.schoolName = school;
  if (gradeMajor) {
    app.settings.classGrade = gradeMajor;
    if (parsed.identitasKelas) {
      app.settings.orgName = `${gradeMajor} ${parsed.identitasKelas}`;
    } else {
      app.settings.orgName = gradeMajor;
    }
  }

  // CASE 1: ADMIN LOGIN (ID seperti A101)
  if (parsed.isAdmin) {
    // If admin password entered and doesn't match, warn user
    const expectedPass = app.settings.adminPassword || 'admin123';
    if (passwordInput && passwordInput !== expectedPass) {
      alert('Password Admin salah! Silakan periksa kembali atau gunakan password default "admin123".');
      return;
    }

    app.settings.adminId = parsed.raw;
    app.saveToStorage();

    const session = {
      role: 'admin',
      school: school,
      classGrade: gradeMajor,
      class_id: parsed.raw,
      parsed: parsed
    };

    localStorage.setItem('kasflow_session', JSON.stringify(session));
    app.currentUser = session;
    app.showPortalByRole('admin');

    showToast(`Selamat datang kembali Admin Bendahara (${parsed.raw})!`, 'success');
    return;
  }

  // CASE 2: SISWA / USER LOGIN (ID seperti A001)
  let student = app.students.find(s => s.class_id === parsed.raw || Number(s.absen) === parsed.absen);
  let studentName = student ? student.name : '';

  if (!student) {
    studentName = prompt(`Halo Siswa Absen ${parsed.absen}! Masukkan nama lengkap Anda:`, `Siswa Absen ${parsed.absen}`);
    if (!studentName) studentName = `Siswa Absen ${parsed.absen}`;

    student = {
      id: 'std-' + Date.now(),
      absen: parsed.absen,
      name: studentName,
      class_id: parsed.raw,
      gender: 'L',
      phone: ''
    };
    app.students.push(student);
    app.saveToStorage();
  }

  const session = {
    role: 'siswa',
    school: school,
    classGrade: gradeMajor,
    class_id: parsed.raw,
    studentId: student.id,
    studentName: student.name,
    parsed: parsed
  };

  localStorage.setItem('kasflow_session', JSON.stringify(session));
  app.currentUser = session;
  app.showPortalByRole('siswa');

  showToast(`Selamat datang di KasFlow, ${student.name}!`, 'success');
}

// Backward-compatibility wrappers
function switchLoginRole(role) {
  if (role === 'admin') {
    switchAuthTab('login');
    const idInput = document.getElementById('login-id');
    if (idInput && !idInput.value) {
      idInput.value = app.settings.adminId || 'A101';
      handleUnifiedIdInput(idInput);
    }
  } else {
    switchAuthTab('login');
    const idInput = document.getElementById('login-id');
    if (idInput && !idInput.value) {
      idInput.value = 'A001';
      handleUnifiedIdInput(idInput);
    }
  }
}

function handleClassIdInput(input, role) {
  handleUnifiedIdInput(input);
}

function handleLoginSiswa(event) {
  handleUnifiedLogin(event);
}

function handleLoginAdmin(event) {
  handleUnifiedLogin(event);
}

// 3. Logout Handler
function handleLogout() {
  if (confirm('Yakin ingin keluar dari akun ini?')) {
    localStorage.removeItem('kasflow_session');
    app.currentUser = null;
    app.showLoginScreen();
    showToast('Anda telah keluar dari sistem', 'info');
  }
}

// 4. Student WhatsApp Confirmation
function handleStudentSendWA() {
  if (!app.currentUser || app.currentUser.role !== 'siswa') return;
  const session = app.currentUser;
  const month = document.getElementById('student-wa-month')?.value || 'Oktober';
  const fee = Number(app.settings.monthlyFee) || 10000;

  const treasurerPhone = (app.settings.treasurerPhone || '').replace(/[^0-9]/g, '');
  let formattedPhone = treasurerPhone;
  if (formattedPhone.startsWith('0')) formattedPhone = '62' + formattedPhone.slice(1);

  const parsed = session.parsed || parseClassId(session.class_id);

  const message = `Halo Bendahara KasFlow (${app.settings.treasurerName || 'Kas'}).\n\n` +
    `Saya ingin konfirmasi pembayaran iuran kas:\n` +
    `- Nama Siswa: ${session.studentName}\n` +
    `- Class ID: ${session.class_id} (Absen ${parsed?.absen || '-'})\n` +
    `- Sekolah: ${session.school || app.settings.schoolName || '-'}\n` +
    `- Untuk Bulan: ${month}\n` +
    `- Nominal: ${formatRupiah(fee)}\n` +
    `- Tanggal: ${formatDateIndo(new Date().toISOString().split('T')[0])}\n\n` +
    `Berikut saya lampirkan bukti transfernya. Mohon untuk diverifikasi dan dicatat ke sistem kas, terima kasih! 🙏`;

  const waUrl = formattedPhone 
    ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  window.open(waUrl, '_blank');
}

// ================= ADMIN TAB NAVIGATION =================
function switchTab(tabId) {
  document.querySelectorAll('.tab-pane').forEach(el => {
    el.classList.add('hidden');
    el.classList.remove('block');
  });

  const activePane = document.getElementById(`tab-content-${tabId}`);
  if (activePane) {
    activePane.classList.remove('hidden');
    activePane.classList.add('block');
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isTarget = btn.getAttribute('data-tab') === tabId;
    if (isTarget) {
      btn.className = 'tab-btn active flex items-center gap-2 px-3 py-1.5 rounded-lg text-amber-900 bg-amber-100 dark:bg-amber-950/70 dark:text-amber-300 font-bold transition-colors';
    } else {
      btn.className = 'tab-btn flex items-center gap-2 px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors';
    }
  });

  app.currentTab = tabId;

  if (tabId === 'dashboard') {
    app.renderDashboard();
  } else if (tabId === 'matriks') {
    app.renderMatriksTable();
  } else if (tabId === 'pemasukan') {
    app.renderPemasukanTable();
  } else if (tabId === 'pengeluaran') {
    app.renderPengeluaranTable();
  } else if (tabId === 'siswa') {
    app.renderSiswaTable();
  } else if (tabId === 'bayar-online') {
    app.renderOnlinePaymentPage();
  } else if (tabId === 'laporan') {
    app.renderRekapBulananTable();
  } else if (tabId === 'pengaturan') {
    app.renderSettingsInputs();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ================= MODAL CONTROLLER =================
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    app.populateStudentSelects();
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

window.addEventListener('click', (e) => {
  if (e.target.classList.contains('fixed') && e.target.id.startsWith('modal-')) {
    closeModal(e.target.id);
  }
});

// Auto-fill Class ID in Add Student Modal based on Absen number
function handleModalAbsenChange(absenVal) {
  const classIdInput = document.getElementById('modal-siswa-classid');
  if (!classIdInput || !absenVal) return;
  const num = parseInt(absenVal, 10);
  if (isNaN(num)) return;

  const letter = app.settings.classLetter || 'A';
  const pad = String(num).padStart(2, '0');
  // Format Siswa: Huruf kelas (A) + '0' (tanda siswa) + 2 angka absen (e.g. A001, A002)
  classIdInput.value = `${letter}0${pad}`;
}

// ================= ADMIN FORM SUBMISSIONS =================

// 1. Submit Kas Masuk
function handleSavePemasukan(event) {
  event.preventDefault();
  const studentId = document.getElementById('modal-in-student').value;
  const month = document.getElementById('modal-in-month').value;
  const amount = parseInt(document.getElementById('modal-in-amount').value, 10);
  const date = document.getElementById('modal-in-date').value;
  const method = document.getElementById('modal-in-method').value;
  const notes = document.getElementById('modal-in-notes').value.trim();

  if (!studentId) {
    alert('Harap pilih nama siswa terlebih dahulu! Jika belum ada siswa, daftarkan siswa di tab Data Siswa.');
    return;
  }

  const student = app.students.find(s => s.id === studentId);
  if (!student) return;

  const newPayment = {
    id: 'pay-' + Date.now(),
    studentId: student.id,
    studentName: student.name,
    class_id: student.class_id || '',
    month: month,
    amount: amount,
    date: date,
    method: method,
    notes: notes
  };

  app.payments.push(newPayment);
  app.saveToStorage();
  app.renderAll();
  closeModal('modal-pemasukan');

  if (typeof confetti === 'function') {
    confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 } });
  }

  showToast(`Sukses mencatat kas ${student.name} (${formatRupiah(amount)})`, 'success');
}

// 2. Submit Pengeluaran
function handleSavePengeluaran(event) {
  event.preventDefault();
  const title = document.getElementById('modal-exp-title').value.trim();
  const category = document.getElementById('modal-exp-cat').value;
  const amount = parseInt(document.getElementById('modal-exp-amount').value, 10);
  const date = document.getElementById('modal-exp-date').value;
  const recipient = document.getElementById('modal-exp-recipient').value.trim();
  const notes = document.getElementById('modal-exp-notes').value.trim();

  if (!title || !amount || !date) {
    alert('Harap lengkapi semua kolom yang wajib diisi!');
    return;
  }

  const newExpense = {
    id: 'exp-' + Date.now(),
    title: title,
    category: category,
    amount: amount,
    date: date,
    recipient: recipient,
    notes: notes
  };

  app.expenses.push(newExpense);
  app.saveToStorage();
  app.renderAll();
  closeModal('modal-pengeluaran');

  showToast(`Pengeluaran "${title}" sebesar ${formatRupiah(amount)} dicatat`, 'info');
}

// 3. Submit Tambah Siswa Baru
function handleSaveSiswa(event) {
  event.preventDefault();
  const name = document.getElementById('modal-siswa-nama').value.trim();
  const absen = document.getElementById('modal-siswa-absen').value;
  const classId = document.getElementById('modal-siswa-classid').value.trim().toUpperCase();
  const gender = document.getElementById('modal-siswa-gender').value;
  const phone = document.getElementById('modal-siswa-wa').value.trim();

  if (!name || !classId) {
    alert('Nama siswa dan Class ID harus diisi!');
    return;
  }

  const parsed = parseClassId(classId);
  if (!parsed) {
    alert('Format Class ID tidak valid! Gunakan format seperti A001 (A = Kelas, 0 = Siswa, 01 = Absen).');
    return;
  }

  const newStudent = {
    id: 'std-' + Date.now(),
    absen: absen ? parseInt(absen, 10) : parsed.absen,
    class_id: parsed.raw,
    name: name,
    gender: gender,
    phone: phone
  };

  app.students.push(newStudent);
  app.saveToStorage();
  app.renderAll();
  closeModal('modal-tambah-siswa');

  document.getElementById('modal-siswa-nama').value = '';
  document.getElementById('modal-siswa-absen').value = '';
  document.getElementById('modal-siswa-classid').value = '';
  document.getElementById('modal-siswa-wa').value = '';

  showToast(`Siswa "${name}" (${parsed.raw}) berhasil ditambahkan`, 'success');
}

// 4. Salin-Tempel Massal Siswa (Bulk Import)
function handleBulkImportSiswa() {
  const textarea = document.getElementById('bulk-import-textarea');
  const prefixInput = document.getElementById('bulk-import-prefix');
  const startAbsenInput = document.getElementById('bulk-import-start-absen');
  if (!textarea) return;

  const rawText = textarea.value.trim();
  if (!rawText) {
    alert('Harap tempelkan daftar nama siswa!');
    return;
  }

  const defaultPrefix = (app.settings.classLetter || 'A') + '0';
  const prefix = (prefixInput?.value || defaultPrefix).trim().toUpperCase();
  let currentAbsen = parseInt(startAbsenInput?.value || '1', 10);
  const lines = rawText.split('\n');
  let addedCount = 0;

  lines.forEach(line => {
    let clean = line.trim();
    if (!clean) return;

    clean = clean.replace(/^[0-9]+[\.\-\)\s]+/, '').trim();
    if (!clean) return;

    const padAbsen = String(currentAbsen).padStart(2, '0');
    const genClassId = prefix + padAbsen;

    app.students.push({
      id: 'std-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      absen: currentAbsen,
      class_id: genClassId,
      name: clean,
      gender: 'L',
      phone: ''
    });

    currentAbsen++;
    addedCount++;
  });

  app.saveToStorage();
  app.renderAll();
  closeModal('modal-import-siswa');
  textarea.value = '';

  showToast(`Berhasil menambahkan ${addedCount} siswa baru beserta Class ID!`, 'success');
}

// 5. WhatsApp Admin Test Confirmation
function sendWAConfirmation() {
  const studentId = document.getElementById('wa-confirm-student').value;
  const month = document.getElementById('wa-confirm-month').value;

  if (!studentId) {
    alert('Pilih siswa terlebih dahulu!');
    return;
  }

  const student = app.students.find(s => s.id === studentId);
  const treasurerPhone = (app.settings.treasurerPhone || '').replace(/[^0-9]/g, '');

  let formattedPhone = treasurerPhone;
  if (formattedPhone.startsWith('0')) formattedPhone = '62' + formattedPhone.slice(1);

  const message = `Halo Bendahara (${app.settings.treasurerName || 'KasFlow'}).\n\n` +
    `Saya ingin konfirmasi pembayaran kas:\n` +
    `- Nama: ${student.name} (${student.class_id || ''})\n` +
    `- Untuk Bulan: ${month}\n` +
    `- Tanggal: ${formatDateIndo(new Date().toISOString().split('T')[0])}\n\n` +
    `Berikut terlampir bukti transfernya, terima kasih! 🙏`;

  const waUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank');
}

// 6. QRIS Upload Handler
function handleQRISUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    alert('Ukuran gambar maksimal 2MB!');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    const base64 = e.target.result;
    app.settings.qrisImage = base64;
    app.saveToStorage();
    app.renderOnlinePaymentPage();
    showToast('Gambar QRIS berhasil diperbarui!', 'success');
  };
  reader.readAsDataURL(file);
}

// 7. Settings Handlers
function saveGeneralSettings() {
  const schoolName = document.getElementById('setting-school-name')?.value.trim();
  const gradeMajor = document.getElementById('setting-grade-major')?.value.trim().toUpperCase();
  const classLetter = document.getElementById('setting-class-letter')?.value.trim().toUpperCase();
  const adminId = document.getElementById('setting-admin-id')?.value.trim().toUpperCase();
  const orgName = document.getElementById('setting-org-name')?.value.trim();
  const period = document.getElementById('setting-period')?.value.trim();
  const fee = parseInt(document.getElementById('setting-fee')?.value, 10) || 10000;
  const tName = document.getElementById('setting-treasurer-name')?.value.trim();
  const tWa = document.getElementById('setting-treasurer-wa')?.value.trim();
  const lName = document.getElementById('setting-leader-name')?.value.trim();
  const lTitle = document.getElementById('setting-leader-title')?.value.trim();
  const aEmail = document.getElementById('setting-admin-email')?.value.trim();
  const aPassword = document.getElementById('setting-admin-password')?.value;

  if (schoolName) app.settings.schoolName = schoolName;
  if (gradeMajor) app.settings.classGrade = gradeMajor;
  if (classLetter) {
    app.settings.classLetter = classLetter;
    app.settings.classPrefix = `${classLetter}0`;
  }
  if (adminId) app.settings.adminId = adminId;
  app.settings.orgName = orgName || (gradeMajor ? `${gradeMajor} ${classLetter || ''}`.trim() : 'KasFlow');
  app.settings.period = period || '2026/2027';
  app.settings.monthlyFee = fee;
  app.settings.treasurerName = tName;
  app.settings.treasurerPhone = tWa;
  app.settings.leaderName = lName;
  app.settings.leaderTitle = lTitle;
  if (aEmail) app.settings.adminEmail = aEmail;
  if (aPassword) app.settings.adminPassword = aPassword;

  app.saveToStorage();
  app.renderAll();
  showToast('Pengaturan KasFlow berhasil disimpan!', 'success');
}

function addNewAccountRow() {
  const container = document.getElementById('settings-accounts-list');
  if (!container) return;

  const div = document.createElement('div');
  div.className = 'flex items-center gap-2 p-2 bg-amber-50/40 dark:bg-slate-700/40 rounded-xl border border-amber-200/60 dark:border-slate-600/50 text-xs';
  div.innerHTML = `
    <input type="text" placeholder="Nama Bank/E-Wallet" class="acc-bank flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
    <input type="text" placeholder="No. Rekening" class="acc-number flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
    <input type="text" placeholder="Atas Nama" class="acc-name flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100">
    <button onclick="removeAccountRow(this)" class="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg">
      <i class="fa-solid fa-trash-can"></i>
    </button>
  `;
  container.appendChild(div);
}

function removeAccountRow(btn) {
  btn.closest('div').remove();
}

function saveAccountSettings() {
  const rows = document.querySelectorAll('#settings-accounts-list > div');
  const accounts = [];

  rows.forEach((r, idx) => {
    const bank = r.querySelector('.acc-bank')?.value.trim();
    const number = r.querySelector('.acc-number')?.value.trim();
    const name = r.querySelector('.acc-name')?.value.trim();

    if (bank && number) {
      accounts.push({
        id: 'acc-' + (idx + 1),
        bank: bank,
        number: number,
        name: name || (app.settings.treasurerName || 'BENDAHARA')
      });
    }
  });

  app.settings.accounts = accounts;
  app.saveToStorage();
  app.renderOnlinePaymentPage();
  showToast('Daftar rekening bank berhasil diperbarui', 'success');
}

// ================= EXPORT & PRINT =================
function exportPemasukanToExcel() {
  const headers = ['No', 'Tanggal Setor', 'Nama Siswa', 'Class ID', 'Bulan Kas', 'Metode Bayar', 'Keterangan', 'Nominal (Rp)'];
  const rows = app.payments.map((p, idx) => [
    idx + 1,
    p.date,
    `"${p.studentName.replace(/"/g, '""')}"`,
    `"${(p.class_id || '').replace(/"/g, '""')}"`,
    p.month,
    p.method || 'Tunai',
    `"${(p.notes || '-').replace(/"/g, '""')}"`,
    p.amount
  ]);

  downloadCSV([headers, ...rows], `KasFlow_Pemasukan_${app.settings.orgName}_${Date.now()}.csv`);
}

function exportPengeluaranToExcel() {
  const headers = ['No', 'Tanggal', 'Nama Pengeluaran', 'Kategori', 'Penerima', 'Catatan', 'Nominal (Rp)'];
  const rows = app.expenses.map((e, idx) => [
    idx + 1,
    e.date,
    `"${e.title.replace(/"/g, '""')}"`,
    e.category,
    `"${(e.recipient || '-').replace(/"/g, '""')}"`,
    `"${(e.notes || '-').replace(/"/g, '""')}"`,
    e.amount
  ]);

  downloadCSV([headers, ...rows], `KasFlow_Pengeluaran_${app.settings.orgName}_${Date.now()}.csv`);
}

function exportMatriksToExcel() {
  const fee = Number(app.settings.monthlyFee) || 10000;
  const targetMonths = 4;
  const headers = ['Absen', 'Nama Siswa', 'Class ID', ...MONTH_SHORT, 'Total Terbayar', 'Sisa Tunggakan'];

  const rows = app.students.map(s => {
    const studentPayments = app.getStudentPayments(s.id, s.absen, s.class_id);
    let totalPaid = 0;

    const monthStatus = MONTH_NAMES.map(m => {
      const p = studentPayments.find(item => item.month === m);
      if (p) {
        totalPaid += Number(p.amount) || fee;
        return 'LUNAS';
      }
      return 'BELUM';
    });

    const tunggakan = Math.max(0, (targetMonths * fee) - totalPaid);

    return [
      s.absen || '',
      `"${s.name.replace(/"/g, '""')}"`,
      `"${(s.class_id || '').replace(/"/g, '""')}"`,
      ...monthStatus,
      totalPaid,
      tunggakan
    ];
  });

  downloadCSV([headers, ...rows], `KasFlow_Matriks_Siswa_${app.settings.orgName}_${Date.now()}.csv`);
}

function downloadCSV(dataArray, filename) {
  const csvContent = '\uFEFF' + dataArray.map(row => row.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/\s+/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('File CSV berhasil diunduh!', 'success');
}

function printOfficialReport() {
  app.updatePrintPreview();
  window.print();
}

// ================= BACKUP & RESTORE =================
function downloadBackupJSON() {
  const backupData = {
    appName: 'KasFlow',
    version: '2.0',
    exportDate: new Date().toISOString(),
    settings: app.settings,
    students: app.students,
    payments: app.payments,
    expenses: app.expenses
  };

  const jsonStr = JSON.stringify(backupData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KasFlow_Backup_${app.settings.orgName}_${new Date().toISOString().split('T')[0]}.json`.replace(/\s+/g, '_');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast('File backup JSON KasFlow berhasil diunduh!', 'success');
}

function restoreBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (data.settings && Array.isArray(data.students)) {
        if (confirm('Yakin ingin memulihkan data dari file ini? Data yang ada saat ini akan ditimpa.')) {
          app.settings = data.settings;
          app.students = data.students || [];
          app.payments = data.payments || [];
          app.expenses = data.expenses || [];
          app.saveToStorage();
          app.renderAll();
          showToast('Data KasFlow berhasil dipulihkan!', 'success');
        }
      } else {
        alert('Format file JSON backup tidak valid!');
      }
    } catch (err) {
      alert('Gagal membaca file JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
}

function confirmResetAllData() {
  if (confirm('Yakin ingin mengosongkan SELURUH data siswa, catatan pembayaran, dan pengeluaran?')) {
    app.payments = [];
    app.expenses = [];
    app.students = [];
    app.saveToStorage();
    app.renderAll();
    showToast('Seluruh data siswa dan kas berhasil dikosongkan', 'info');
  }
}

// ================= TOAST NOTIFICATION UTILITY =================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  const bgColor = type === 'success' 
    ? 'bg-emerald-600 text-white' 
    : (type === 'error' ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950 font-bold');
  const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info');

  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold ${bgColor} transform transition-all duration-300 translate-y-2 opacity-0`;
  toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
