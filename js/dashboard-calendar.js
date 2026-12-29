    // Dashboard Render Data & Admin Logic
    async function initDashboard(user, slips) {
        renderDashboard(user, slips);
        if (ALLOWED_ADMIN_ROLES.includes(user.position)) {
            UI.show('admin-panel');
            await prepareAdminData();
            populateAdminDropdown(user.code);
            updateManualButtonState();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        } else UI.hide('admin-panel');
    }

    function setProfileLoading(isLoading) {
    const avatarBox = UI.el('profile-avatar-box');
    const initialEl = UI.el('profile-initial');
    const namaEl = UI.el('profile-nama');
    const jabatanEl = UI.el('profile-jabatan');
    const noidEl = UI.el('profile-noid');

    if (isLoading) {
        if (avatarBox) avatarBox.classList.add('animate-pulse');
        if (initialEl) initialEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-base"></i>`;
        if (namaEl) namaEl.innerHTML = `<span class="inline-block h-5 w-36 bg-slate-200 rounded-md animate-pulse"></span>`;
        if (jabatanEl) jabatanEl.innerHTML = `<span class="inline-block h-3.5 w-20 bg-slate-200 rounded animate-pulse"></span>`;
        if (noidEl) noidEl.innerHTML = `<span class="inline-block h-3.5 w-16 bg-slate-200 rounded animate-pulse"></span>`;
    } else {
        if (avatarBox) avatarBox.classList.remove('animate-pulse');
    }
}

function renderDashboard(user, slips) {
    setProfileLoading(false);
    const namaKaryawan = user.name || user.username || 'Karyawan';
    UI.el('profile-nama').innerText = namaKaryawan;
    UI.el('profile-jabatan').innerText = user.position || "-"; 
    UI.el('profile-noid').innerText = "ID: " + user.code;
    UI.el('profile-initial').innerText = namaKaryawan.charAt(0).toUpperCase();
    UI.el('total-slip-badge').innerText = slips.length + " Slip";

        const btnSettings = UI.el('btn-settings-profile');
        const sessionUser = JSON.parse(localStorage.getItem("attendance_user") || 'null');
        if (sessionUser && btnSettings) {
            user.code !== sessionUser.code ? UI.hide('btn-settings-profile') : UI.show('btn-settings-profile');
        }

        loadCalendarData(user);

        const container = UI.el('slips-container');
        if (slips.length === 0) {
            container.innerHTML = `<div class="text-center bg-white rounded-xl p-8 border border-slate-100 shadow-sm"><i data-lucide="file-x" class="w-12 h-12 text-slate-300 mx-auto mb-3"></i><p class="text-slate-500 text-sm">Belum ada riwayat slip gaji.</p></div>`;
            if (typeof lucide !== 'undefined') lucide.createIcons(); return; 
        }

        let slipsHTML = '';
        slips.forEach((slip, index) => {
            const lemburRow = slip.lembur > 0 ? `<div class="flex justify-between items-center"><span class="text-slate-600">Lembur</span><span class="font-medium text-blue-600">+ ${formatRupiah(slip.lembur)}</span></div>` : '';
const bonusRow = slip.bonus > 0 ? `<div class="flex justify-between items-center"><span class="text-slate-600">Bonus Kehadiran/Omset</span><span class="font-medium text-emerald-600">+ ${formatRupiah(slip.bonus)}</span></div>` : '';
            const potonganRow = slip.potongan > 0 ? `<div class="flex justify-between items-center"><span class="text-slate-600">Potongan</span><span class="font-medium text-red-500">- ${formatRupiah(slip.potongan)}</span></div>` : '';

            slipsHTML += `
                <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-4">
                    <div class="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center cursor-pointer hover:bg-slate-50 transition-colors" onclick="toggleDetails('slip-${index}')">
                        <div class="flex flex-col">
                            <span class="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-1">Periode</span>
                            <span class="font-bold text-slate-800">${formatPeriod(slip.periode)}</span>
                        </div>
                        <div class="flex items-center gap-3 text-right">
                            <div class="flex flex-col">
                                <span class="text-xs text-slate-500 mb-1">Total Diterima</span>
                                <span class="font-bold text-emerald-600">${formatRupiah(slip.total_gaji || 0)}</span>
                            </div>
                            <div class="bg-blue-100 text-blue-600 p-1.5 rounded-md w-7 h-7 flex items-center justify-center">
                                <i data-lucide="chevron-down" class="w-4 h-4 transition-transform duration-200" id="icon-slip-${index}"></i>
                            </div>
                        </div>
                    </div>
                    <div id="slip-${index}" class="hidden">
                        <div class="p-4 space-y-4">
                            <div class="grid grid-cols-2 gap-4">
                                <div class="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                    <div class="text-xs text-slate-500 mb-1">Total Kehadiran</div>
                                    <div class="font-semibold text-slate-800">${slip.total_kehadiran || '0'} Hari</div>
                                </div>
                                <div class="bg-slate-50 p-3 rounded-lg border border-slate-100">
                                    <div class="text-xs text-slate-500 mb-1">Absen / Izin</div>
                                    <div class="font-semibold text-slate-800">${slip.absen_izin || '0'} Hari</div>
                                </div>
                            </div>
                            <hr class="border-slate-100">
                            <div class="space-y-2 text-sm">
                                <div class="flex justify-between items-center"><span class="text-slate-600">Gaji Pokok</span><span class="font-medium text-slate-800">${formatRupiah(slip.gaji_pokok || 0)}</span></div>
                                ${lemburRow}${bonusRow}${potonganRow}
                            </div>
                            <div class="mt-4 pt-3 border-t border-dashed border-slate-300 flex justify-between items-center">
                                <span class="font-bold text-slate-800">Total Gaji Bersih</span>
                                <span class="text-lg font-bold text-emerald-600">${formatRupiah(slip.total_gaji || 0)}</span>
                            </div>
                        </div>
                    </div>
                </div>`;
        });
        container.innerHTML = slipsHTML;
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    window.toggleDetails = function(id) {
        const el = UI.el(id); const icon = UI.el('icon-' + id);
        if (el.classList.contains('hidden')) { UI.show(id); icon.classList.add('rotate-180'); } 
        else { UI.hide(id); icon.classList.remove('rotate-180'); }
    };

    async function loadCalendarData(user) {
        AppState.user = user;
        try {
            const [ { data: attendance }, { data: holidays } ] = await Promise.all([
                supabaseClient.from('attendance').select('date, "employeeCode", "checkIn", "checkOut"').eq('employeeCode', user.code),
                supabaseClient.from('holidays').select('start_date, end_date')
            ]);
            AppState.attendance = attendance || []; AppState.holidays.clear();
            
            (holidays || []).forEach(h => {
                const startStr = h.start_date.split(' ')[0].split('T')[0]; 
                const endStr = (h.end_date || h.start_date).split(' ')[0].split('T')[0];
                let dStart = new Date(startStr + 'T00:00:00Z'), dEnd = new Date(endStr + 'T00:00:00Z');
                for (let d = new Date(dStart); d <= dEnd; d.setUTCDate(d.getUTCDate() + 1)) AppState.holidays.add(d.toISOString().split('T')[0]);
            });
            updatePeriods(); 
        } catch(e) {}
    }

  function updatePeriods() {
    const filter = UI.el('periodFilter'); 
    const filterSlips = UI.el('periodFilterSlips');
    let optionsHTML = ''; 
    const start = parseStartDate(AppState.user?.start_date), todayUTC = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
    let currentPeriodIdx = 0;
    
    // 1. Tambahkan kode untuk menghitung total periode (selisih bulan dari awal bekerja hingga hari ini)
    let totalPeriods = (todayUTC.getUTCFullYear() - start.getUTCFullYear()) * 12 + (todayUTC.getUTCMonth() - start.getUTCMonth()) + 1;
    // Pastikan minimal selalu ada 1 periode meskipun hasilnya kurang dari 1
    if (totalPeriods < 1) totalPeriods = 1;
    
    // 2. Ganti angka 12 pada perulangan di bawah ini dengan variabel totalPeriods
    for (let i = 0; i < totalPeriods; i++) {
        const dStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, start.getUTCDate()));
        const dEnd = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth() + 1, dStart.getUTCDate() - 1));
        if (todayUTC >= dStart) currentPeriodIdx = i;
        optionsHTML += `<option value="${i}">Periode ${dStart.getUTCDate()} ${dStart.toLocaleString('id-ID', {month:'short', timeZone: 'UTC'})} - ${dEnd.getUTCDate()} ${dEnd.toLocaleString('id-ID', {month:'short', timeZone: 'UTC'})} ${dEnd.getUTCFullYear()}</option>`;
    }
    
    // Memperbarui kedua dropdown agar identik (scrol dari class di html)
    if (filter) { filter.innerHTML = optionsHTML; filter.value = currentPeriodIdx; }
    if (filterSlips) { filterSlips.innerHTML = optionsHTML; filterSlips.value = currentPeriodIdx; }
    
    renderCalendar();
    renderSlipsView();
}

    function renderCalendar() {
        const kary = AppState.user; if (!kary) return; 
        const periodIdx = parseInt(UI.el('periodFilter').value) || 0;
        const view = UI.el('calendarView'); let calendarHTML = ''; 
        const start = parseStartDate(kary.start_date);
        const isPartTime = !!(kary.position && String(kary.position).toLowerCase().replace(/-/g, ' ').includes('part time'));
        
        UI.toggleFlex('legenda-part-time-1', isPartTime); UI.toggleFlex('legenda-part-time-2', isPartTime);

        const shiftDays = parseInt(kary.shift_type) === 2 ? [4, 5, 6] : [1, 2, 3];
        const jamKerja = parseFloat(kary.working_hours) || 8;
        const now = new Date(), todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
        const dStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + periodIdx, start.getUTCDate()));
        const dEnd = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth() + 1, dStart.getUTCDate() - 1));

        const daysInPeriod = Math.round((dEnd - dStart) / (1000 * 60 * 60 * 24)) + 1;
        const dailyData = {};
        AppState.attendance.forEach(r => { dailyData[r.date] = { jam: { masuk: (r.checkIn && r.checkIn !== '--') ? r.checkIn : null, keluar: (r.checkOut && r.checkOut !== '--') ? r.checkOut : null } }; });

        let wajibDaysSet = new Set(), coveredDaysSet = new Set();
        if (isPartTime) {
            let weeks = [], currentWeek = { targetDays: [], attendedDays: [] };
            for (let i = 0; i < daysInPeriod; i++) {
                const d = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth(), dStart.getUTCDate() + i));
                const dateStr = d.toISOString().split('T')[0], dayOfWeek = d.getUTCDay();
                const isLibur = AppState.holidays.has(dateStr), hasMasuk = dailyData[dateStr] && (dailyData[dateStr].jam.masuk || dailyData[dateStr].jam.keluar);
                
                if (!isLibur && shiftDays.includes(dayOfWeek)) currentWeek.targetDays.push(dateStr);
                if (hasMasuk) currentWeek.attendedDays.push(dateStr);
                if (dayOfWeek === 0 || i === daysInPeriod - 1) { weeks.push(currentWeek); currentWeek = { targetDays: [], attendedDays: [] }; }
            }
            let balanceSurplus = 0; 
            weeks.forEach(w => {
                const attendedOnTarget = w.targetDays.filter(td => w.attendedDays.includes(td)).length;
                let availableSurplus = Math.max(0, balanceSurplus) + (w.attendedDays.length - attendedOnTarget);
                w.targetDays.forEach(td => {
                    if (availableSurplus > 0 && !w.attendedDays.includes(td)) { coveredDaysSet.add(td); availableSurplus--; } 
                    else wajibDaysSet.add(td);
                });
                balanceSurplus = balanceSurplus + w.attendedDays.length - w.targetDays.length;
            });
        }

        let totalDurasi = 0, hariMasuk = 0, totalHariKerja = 0, hariBolos = 0, dataLengkap = true;
        let hariTerlambat = 0, totalMenitTerlambat = 0;
        const parseToMinutes = (t) => {
            if (!t || t === '--') return null;
            const p = String(t).trim().split(':');
            if (p.length < 2) return null;
            const h = parseInt(p[0], 10), m = parseInt(p[1], 10);
            if (Number.isNaN(h) || Number.isNaN(m)) return null;
            return h * 60 + m;
        };
        const formatLateDuration = (mins) => {
            if (mins <= 0) return '0m';
            const h = Math.floor(mins / 60), m = mins % 60;
            if (h > 0 && m > 0) return h + 'j ' + m + 'm';
            if (h > 0) return h + 'j';
            return m + 'm';
        };
        const targetMasukMenit = parseToMinutes(kary.check_in_target);
        const formatWaktu = (waktu) => waktu ? (waktu.split(':').length >= 2 ? `${parseInt(waktu.split(':')[0])}:${waktu.split(':')[1]}` : waktu) : "";
        for(let i = 0; i < dStart.getUTCDay(); i++) calendarHTML += `<div class="p-1 md:p-2 rounded-lg min-h-[60px] md:min-h-[85px]"></div>`;

        for (let i = 0; i < daysInPeriod; i++) {
            const d = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth(), dStart.getUTCDate() + i));
            const dateStr = d.toISOString().split('T')[0], data = dailyData[dateStr];
            const isAhad = d.getUTCDay() === 0, dayOfWeek = d.getUTCDay(), isLibur = AppState.holidays.has(dateStr);
            const hasMasuk = data && data.jam.masuk, hasKeluar = data && data.jam.keluar, attendedAny = hasMasuk || hasKeluar;
            let lateBadge = '';
            // Akumulasi keterlambatan hanya dihitung berdasarkan absen masuk (checkIn) > target + toleransi 5 menit
            if (hasMasuk && targetMasukMenit !== null && !isLibur && !isAhad) {
                const masukMenit = parseToMinutes(data.jam.masuk);
                if (masukMenit !== null) {
                    const diffMenit = masukMenit - targetMasukMenit;
                    if (diffMenit > 5 && diffMenit <= 240) {
                        hariTerlambat++;
                        totalMenitTerlambat += diffMenit;
                        lateBadge = '<div class="mt-0.5 px-1 bg-amber-600/20 text-amber-950 rounded text-[7px] font-bold">+' + diffMenit + 'm</div>';
                    }
                }
            }
            const isWajib = isPartTime && wajibDaysSet.has(dateStr), isCovered = isPartTime && coveredDaysSet.has(dateStr), isExtraShift = isPartTime && attendedAny && !shiftDays.includes(dayOfWeek);

            if (d <= todayUTC) {
                if (isPartTime) { if (shiftDays.includes(dayOfWeek) && !isLibur) totalHariKerja++; if (attendedAny) hariMasuk++; } 
                else { if (!isAhad && !isLibur) { totalHariKerja++; if (attendedAny) hariMasuk++; else hariBolos++; } else if (attendedAny) hariMasuk++; }
            }

            let bg = 'bg-white border-slate-200', info = "", indicator = "";
            if (isPartTime) {
                if (isWajib) indicator = `<span class="absolute -top-1 -right-1 flex h-3 w-3 z-10"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span><span class="relative flex justify-center items-center rounded-full h-full w-full bg-rose-500 shadow border-2 text-[7px] text-white">!</span></span>`;
                else if (isCovered) indicator = `<span class="absolute -top-1 -right-1 flex h-3 w-3 z-10"><span class="relative flex justify-center items-center rounded-full h-full w-full bg-emerald-400 shadow border-2 text-[7px] text-white">✓</span></span>`;
                else if (isExtraShift) indicator = `<span class="absolute -top-1 -left-1 flex h-3 w-3 z-10"><span class="relative flex justify-center items-center rounded-full h-full w-full bg-blue-500 shadow border-2 text-[7px] text-white">+</span></span>`;
            }

            if (isLibur) {
                bg = 'bg-blue-100 border-blue-300 text-blue-900';
                if (hasMasuk || hasKeluar) {
                    let tD = ""; if (hasMasuk && hasKeluar) { const dur = hitungDurasiDecimal(data.jam.masuk, data.jam.keluar); totalDurasi += dur; tD = `<div class="mt-0.5 px-1 bg-white/50 rounded text-[8px] font-bold">${dur.toFixed(2)}j</div>`; }
                    info = indicator + `<div class="text-[8px] md:text-[9px] font-medium mt-0.5">M ${formatWaktu(data.jam.masuk)}</div><div class="text-[8px] md:text-[9px] font-medium">K ${formatWaktu(data.jam.keluar)}</div>${tD}`;
                } else info = indicator + `<div class="text-[8px] mt-1 font-bold opacity-60">LIBUR</div>`;
            } else if (hasMasuk && hasKeluar) {
                bg = 'bg-emerald-500 border-emerald-600 text-white shadow-sm'; const durasi = hitungDurasiDecimal(data.jam.masuk, data.jam.keluar); totalDurasi += durasi;
                info = indicator + `<div class="text-[8px] md:text-[10px] opacity-90 mt-0.5">M ${formatWaktu(data.jam.masuk)}</div><div class="text-[8px] md:text-[10px] opacity-90">K ${formatWaktu(data.jam.keluar)}</div><div class="mt-0.5 px-1 bg-white/20 rounded text-[8px] font-bold">${durasi.toFixed(2)}j</div>${lateBadge}`;
            } else if (hasMasuk) { bg = 'bg-amber-400 border-amber-500 text-amber-900 shadow-sm'; info = indicator + `<div class="text-[8px] md:text-[10px] mt-1 bg-white/30 px-1 py-0.5 rounded">M ${formatWaktu(data.jam.masuk)}</div>${lateBadge}`; dataLengkap = false; } 
            else if (hasKeluar) { bg = 'bg-rose-500 border-rose-600 text-white shadow-sm'; info = indicator + `<div class="text-[8px] md:text-[10px] mt-1 bg-white/20 px-1 py-0.5 rounded">K ${formatWaktu(data.jam.keluar)}</div>`; dataLengkap = false; } 
            else if (d < todayUTC && !isLibur && !isAhad) { 
                if (isPartTime) { if (isWajib) { bg = 'bg-red-50 text-red-500'; info = indicator + `<div class="text-[8px] mt-1 font-bold opacity-80">ALFA</div>`; } else if (isCovered) { bg = 'bg-emerald-50 text-emerald-600'; info = indicator + `<div class="text-[7px] mt-1 font-bold opacity-80">BEBAS</div>`; } else bg = 'bg-slate-50 opacity-70'; } else bg = 'bg-slate-100 text-slate-400';
            } else if (isAhad) bg = 'bg-red-50 border-red-100 text-red-400';
            else if (d >= todayUTC) info = indicator + info;
            
            calendarHTML += `<div class="p-1 border rounded-lg relative ${bg} min-h-[60px] md:min-h-[85px] flex flex-col items-center justify-start pt-1.5 transition-colors"><span class="font-bold text-[10px] md:text-xs">${d.getUTCDate()}</span>${info}</div>`;
        }
        
        view.innerHTML = calendarHTML;
        if (isPartTime) hariBolos = Math.max(0, totalHariKerja - hariMasuk);
        const selisih = totalDurasi - (hariMasuk * jamKerja), diffDisplay = UI.el('diffHoursDisplay');
        if (dataLengkap) { diffDisplay.innerText = selisih.toFixed(2); diffDisplay.className = selisih >= 0 ? "text-sm md:text-base font-bold text-emerald-600" : "text-sm md:text-base font-bold text-rose-600"; } 
        else { diffDisplay.innerText = "Tdk Lengkap"; diffDisplay.className = "text-[9px] font-bold text-amber-600 flex items-center h-full justify-center"; }
        UI.el('attendanceSummary').innerText = `${hariMasuk}/${totalHariKerja}`;
        if (UI.el('absenceSummary')) UI.el('absenceSummary').innerText = hariBolos;
        if (UI.el('lateDaysSummary')) {
            UI.el('lateDaysSummary').innerText = targetMasukMenit === null ? '-' : (hariTerlambat + ' Hari');
        }
        if (UI.el('lateDurationSummary')) {
            UI.el('lateDurationSummary').innerText = targetMasukMenit === null ? '-' : formatLateDuration(totalMenitTerlambat);
        }
    }

    UI.el('periodFilter').addEventListener('change', renderCalendar);

    async function prepareAdminData() {
        try {
            const [ { data: employees }, { data: attendance }, { data: holidays } ] = await Promise.all([
                supabaseClient.from('employees').select('*').order('name'),
                supabaseClient.from('attendance').select('*'),
                supabaseClient.from('holidays').select('*')
            ]);
            AppState.admin.attendance = attendance || [];
            if (AppState.holidays.size === 0 && holidays) {
                holidays.forEach(h => {
                    let dStart = new Date(h.start_date.split('T')[0] + 'T00:00:00Z'), dEnd = new Date((h.end_date || h.start_date).split('T')[0] + 'T00:00:00Z');
                    for (let d = new Date(dStart); d <= dEnd; d.setUTCDate(d.getUTCDate() + 1)) AppState.holidays.add(d.toISOString().split('T')[0]);
                });
            }
            AppState.admin.employees = {};
            (employees || []).forEach(emp => { AppState.admin.employees[emp.code] = { nama: emp.name, start: parseStartDate(emp.start_date), jamKerja: parseFloat(emp.working_hours) || 8, position: emp.position, shift_type: emp.shift_type, raw: emp }; });
        } catch (e) {}
    }

    function populateAdminDropdown(currentCode) {
        const select = UI.el('adminEmployeeSelect');
        let optionsHTML = '<option value="" disabled>-- Pilih Karyawan --</option>'; 
        Object.entries(AppState.admin.employees).forEach(([code, data]) => {
            optionsHTML += `<option value="${code}" ${code === currentCode ? 'selected' : ''}>${data.nama} (${data.position.includes('Part Time') ? 'Part Time' : 'Reguler'})</option>`;
        });
        select.innerHTML = optionsHTML;
    }

    window.onAdminSelectEmployee = async function(selectedCode) {
    setProfileLoading(true);
    const selectEl = UI.el('adminEmployeeSelect');
    if (selectEl) selectEl.disabled = true;

    try {
        const selectedUserRaw = AppState.admin.employees[selectedCode].raw;
        const { data: slips } = await supabaseClient
            .from('gaji')
            .select('*')
            .eq('noid', selectedCode)
            .order('id', { ascending: false });
        renderDashboard(selectedUserRaw, slips || []);
    } finally {
        if (selectEl) selectEl.disabled = false;
    }
};

    window.triggerManualSend = function() {
        if (Object.keys(AppState.admin.employees).length === 0) { alert("Data belum selesai dimuat."); return; }
        checkAndNotifyPartTimeSchedule(true);
    };

    function checkAndNotifyPartTimeSchedule(isManualTrigger = false) {
        // [Logic tetap sama]
        const today = new Date(), lookaheadDays = 7; let newSchedule = {};
        Object.entries(AppState.admin.employees).forEach(([noid, kary]) => {
            if (!kary.position || !kary.position.toLowerCase().includes('part time')) return;
            const shiftDays = parseInt(kary.shift_type) === 2 ? [4, 5, 6] : [1, 2, 3];
            let dStart, dEnd; const start = kary.start, todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
            for (let i = 0; i < 12; i++) {
                dStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, start.getUTCDate()));
                dEnd = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth() + 1, dStart.getUTCDate() - 1));
                if (todayUTC >= dStart && todayUTC <= dEnd) break; 
            }
            if(!dStart || !dEnd) return;

            const daysInPeriod = Math.round((dEnd - dStart) / (1000 * 60 * 60 * 24)) + 1, dailyData = {};
            AppState.admin.attendance.filter(r => r.employeeCode === noid).forEach(r => { dailyData[r.date] = { jam: { masuk: (r.checkIn && r.checkIn !== '--') ? r.checkIn : null, keluar: (r.checkOut && r.checkOut !== '--') ? r.checkOut : null } }; });

            let wajibDaysSet = new Set(), weeks = [], currentWeek = { targetDays: [], attendedDays: [] };
            for (let i = 0; i < daysInPeriod; i++) {
                const d = new Date(Date.UTC(dStart.getUTCFullYear(), dStart.getUTCMonth(), dStart.getUTCDate() + i)), dateStr = d.toISOString().split('T')[0], dayOfWeek = d.getUTCDay();
                const isLibur = AppState.holidays.has(dateStr), hasMasuk = dailyData[dateStr] && (dailyData[dateStr].jam.masuk || dailyData[dateStr].jam.keluar);
                if (!isLibur && shiftDays.includes(dayOfWeek)) currentWeek.targetDays.push(dateStr);
                if (hasMasuk) currentWeek.attendedDays.push(dateStr);
                if (dayOfWeek === 0 || i === daysInPeriod - 1) { weeks.push(currentWeek); currentWeek = { targetDays: [], attendedDays: [] }; }
            }
            let balanceSurplus = 0; 
            weeks.forEach(w => {
                const attendedOnTarget = w.targetDays.filter(td => w.attendedDays.includes(td)).length;
                let availableSurplus = Math.max(0, balanceSurplus) + (w.attendedDays.length - attendedOnTarget);
                w.targetDays.forEach(td => { if (availableSurplus > 0 && !w.attendedDays.includes(td)) availableSurplus--; else wajibDaysSet.add(td); });
                balanceSurplus = balanceSurplus + w.attendedDays.length - w.targetDays.length;
            });
            let upcomingWajib = [];
            for(let i = 1; i <= lookaheadDays; i++) {
                let futureDate = new Date(); futureDate.setDate(today.getDate() + i);
                let fStr = futureDate.toISOString().split('T')[0]; if (wajibDaysSet.has(fStr)) upcomingWajib.push(fStr);
            }
            newSchedule[noid] = upcomingWajib;
        });

        let msg = "📢 *UPDATE JADWAL PART-TIME* 📢\nBerlaku untuk 7 hari ke depan:\n\n";
        let count = 0;
        Object.entries(newSchedule).forEach(([noid, dates]) => {
            const nama = AppState.admin.employees[noid].nama;
            if (dates.length > 0) msg += `👤 *${nama}*\n   Wajib Masuk: ${dates.map(d => new Date(d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })).join(', ')}\n`;
            else msg += `👤 *${nama}*\n   Wajib Masuk: Bebas 🎉\n`;
            count++;
        });

        if (isManualTrigger) {
            localStorage.setItem('lastManualSendDate', getTodayDateString());
            if (count > 0) {
                fetch('https://api.fonnte.com/send', {
                    method: 'POST', headers: { 'Authorization': 'AiHV4a6BXReg6pGaariC', 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: newSearchParams({ target: '120363421730994663@g.us', message: msg + "\n_Pesan dikirim manual_\n\nCc: @6281355730352" })
                });
            } else alert("Tidak ada karyawan part-time.");
            alert("Pesan rekap jadwal berhasil dikirim!"); updateManualButtonState();
        }
    }

    function updateManualButtonState() {
        const btn = UI.el('btnManualSend');
        if (localStorage.getItem('lastManualSendDate') === getTodayDateString()) {
            btn.disabled = true; btn.innerHTML = `<i data-lucide="check-circle" class="w-3 h-3 inline"></i> Terkirim Hari Ini`;
            btn.className = "text-[10px] sm:text-xs bg-slate-400 text-white font-bold py-1.5 px-3 rounded-lg shadow-sm cursor-not-allowed flex items-center gap-1";
        } else {
            btn.disabled = false; btn.innerHTML = `<i data-lucide="message-square" class="w-3 h-3 inline"></i> Kirim WA`;
            btn.className = "text-[10px] sm:text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded-lg shadow-sm transition-colors flex items-center gap-1";
        }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
