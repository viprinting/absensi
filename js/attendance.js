    async function updateLiveAttendanceSummary(isLoadingSheet = false) {
        const summaryContainer = UI.el('daily-attendance-summary');
        if (!summaryContainer) return;
        
        summaryContainer.classList.remove('hidden');
        if (isLoadingSheet) {
            summaryContainer.innerHTML = `
            <div class="flex flex-col items-center justify-center py-6 px-2 text-center">
                <div class="bg-indigo-50 text-indigo-500 w-12 h-12 rounded-full flex items-center justify-center mb-3">
                    <i class="fa-solid fa-arrows-rotate fa-spin text-xl"></i>
                </div>
                <h4 class="text-sm font-bold text-slate-700 uppercase tracking-wider mb-1">Sinkronisasi Data</h4>
                <p class="text-xs text-slate-500 mb-5">Memuat data presensi dan master karyawan...</p>
                <div class="w-full space-y-2 animate-pulse">
                    <div class="h-10 bg-slate-200/70 rounded-lg w-full"></div>
                    <div class="h-10 bg-slate-200/70 rounded-lg w-full"></div>
                </div>
            </div>`;
            return; 
        }

        const todayStr = getLocalDateString();
        const recordsToUse = typeof cachedRecords !== 'undefined' ? cachedRecords : [];
        const presentRecords = recordsToUse.filter(r => r.date === todayStr && r.checkIn && r.checkIn !== "--").sort((a, b) => b.checkIn.localeCompare(a.checkIn));
        const notPresentEmployees = await getNotPresentEmployees();

        let html = `<div class="flex flex-col gap-6">`;
        html += `<div><h4 class="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2 flex items-center gap-1.5"><i class="fa-solid fa-user-check"></i> Sudah Hadir (${presentRecords.length})</h4>`;
            
        if (presentRecords.length > 0) {
            html += `<ul class="space-y-1.5 max-h-48 overflow-y-auto pr-2 custom-scrollbar">`;
            presentRecords.forEach(r => {
                html += `<li class="flex justify-between items-center bg-emerald-50/50 border border-emerald-100 px-3 py-2 rounded-lg text-sm text-emerald-800 transition-all hover:bg-emerald-50">
                    <span class="font-semibold">${r.employeeName || 'Karyawan'}</span>
                    <div class="flex gap-2">
                        <span class="text-xs font-mono bg-emerald-100 px-2 py-1 rounded-md" title="Masuk">${r.checkIn}</span>
                        ${r.checkOut && r.checkOut !== '--' ? `<span class="text-xs font-mono bg-rose-100 text-rose-700 px-2 py-1 rounded-md" title="Keluar">${r.checkOut}</span>` : ''}
                    </div></li>`;
            });
            html += `</ul>`;
        } else {
            html += `<p class="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">Belum ada presensi masuk hari ini.</p>`;
        }
        html += `</div><hr class="border-slate-100">`;

        html += `<div><h4 class="text-xs font-bold text-rose-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><i class="fa-solid fa-user-clock"></i> Belum Hadir (${notPresentEmployees.length})</h4>`;
            
        if (notPresentEmployees.length > 0) {
            html += `<ul class="space-y-1.5 max-h-48 overflow-y-auto pr-2 custom-scrollbar">`;
            notPresentEmployees.forEach(emp => {
                html += `<li class="flex justify-between items-center bg-slate-50 border border-slate-100 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100 transition-all">
                    <span class="font-semibold">${emp.name}</span>
                    <span class="text-[10px] uppercase font-bold text-slate-400 bg-white px-2 py-1 rounded shadow-sm border border-slate-200">${emp.code}</span>
                </li>`;
            });
            html += `</ul>`;
        } else {
            html += `<p class="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">Semua karyawan sudah hadir.</p>`;
        }
        html += `</div></div>`; 
        summaryContainer.innerHTML = html;
    }

    async function refreshDashboardData() {
        try {
            updateLiveAttendanceSummary(true); 
            const rawData = await apiService.fetchAllRecords();
            cachedRecords = rawData.map(r => ({ ...r, date: formatDate(r.date), checkIn: cleanTime(r.checkIn), checkOut: cleanTime(r.checkOut) }));
            await updateLiveAttendanceSummary(false);
        } catch (err) { 
            console.error(err); 
            showToast("Sinkronisasi Gagal", "Gagal memperbarui data dari cloud.", "error");
            await updateLiveAttendanceSummary(false); 
        }
    }

    let typingTimer;
    UI.el('employee-code-input').addEventListener('input', (e) => {
        clearTimeout(typingTimer);
        const code = e.target.value.toUpperCase();
        const btnCheckOut = UI.el('btn-check-out');
        const resolveText = UI.el('employee-resolved-name');
        
        UI.hide('btn-check-out');
        if (code.length === 0) {
            resolveText.textContent = "Silakan masukkan 6 digit kode Anda...";
            resolveText.className = "mt-3 text-sm text-slate-500 font-medium";
            btnCheckOut.disabled = true;
            return;
        }
        if (code.length < 6) {
            resolveText.textContent = "Mencari data...";
            btnCheckOut.disabled = true;
            return;
        }

        typingTimer = setTimeout(async () => {
            e.target.disabled = true; 
            const res = await apiService.verifyEmployee(code);
            e.target.disabled = false;

            if (res.success) {
                e.target.blur(); 
                resolveText.innerHTML = `<span class="text-emerald-600 font-bold"><i class="fa-solid fa-circle-check"></i> Karyawan Dikenali: ${res.user.name}</span>`;
                
                if (!res.record) {
                    const imageBlob = await startCountdownAndSnap();
                    if (!imageBlob) {
                        e.target.value = ""; 
                        resolveText.textContent = "Silakan masukkan 6 digit kode Anda...";
                        resolveText.className = "mt-3 text-sm text-slate-500 font-medium transition-all duration-300";
                        return; 
                    }
                    const time = new Date().toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':');
                    await apiService.createRecord(res.user.code, res.user.name, time);
await generateAndSendDailyTasks(res.user);
                    sebutkanNama(`Selamat bekerja, ${res.user.username}`);
                    showToast("Berhasil Masuk!", `Selamat bekerja, ${res.user.name}. Waktu: ${time}`, "success");
                    e.target.value = ""; 
                    setTimeout(() => resolveText.textContent = "Silakan masukkan 6 digit kode Anda...", 2000);
                    
                    await refreshDashboardData(); 
                    sendTelegramNotification(res.user.name, "Absen Masuk", imageBlob);
                    if (currentUser) loadCalendarData(currentUser); 
                    
                } else if (!res.record.checkOut || res.record.checkOut === '--') {
                    UI.show('btn-check-out');
                    btnCheckOut.disabled = false;
                    btnCheckOut.dataset.code = code; 
                    btnCheckOut.dataset.username = res.user.username;
                    btnCheckOut.dataset.name = res.user.name; 
                    showToast("Informasi", "Anda sudah absen masuk. Silakan klik tombol 'Absen Pulang' jika ingin mengakhiri shift.", "info");
                } else {
                    sebutkanNama("Anda sudah menyelesaikan absensi hari ini.");
                    showToast("Perhatian", "Anda sudah menyelesaikan absensi hari ini (Masuk & Keluar).", "error");
                    e.target.value = ""; 
                }
            } else {
                e.target.focus();
                if (res.reason === 'no_schedule') {
                    resolveText.innerHTML = `<span class="text-amber-500 font-bold"><i class="fa-solid fa-circle-exclamation"></i> Jadwal Presensi Belum Diatur</span>`;
                    sebutkanNama("Maaf, jadwal presensi Anda belum diatur di sistem.");
                    showToast("Akses Ditolak", "Anda tidak diwajibkan absensi atau jadwal belum diatur.", "error");
                } else {
                    resolveText.innerHTML = `<span class="text-rose-500 font-bold"><i class="fa-solid fa-circle-xmark"></i> Kode Karyawan Tidak Valid</span>`;
                    sebutkanNama("Kode karyawan tidak valid.");
                    showToast("Gagal", "Kode tidak terdaftar di sistem.", "error");
                }
            }
        }, 500);
    });

    UI.el('btn-check-out').onclick = async function() {
        const code = this.dataset.code;
        const username = this.dataset.username;
        const fallbackName = cachedRecords.find(r => r.employeeCode === code)?.employeeName || "Karyawan";
        const name = this.dataset.name || fallbackName;
        if (!code) return;

        // --- VALIDASI TUGAS (DIPERBARUI) ---
        const todayStr = getLocalDateString();
        const { data: unfinishedTasks } = await supabaseClient.from('daily_task_logs')
            .select('id').eq('pic_id', currentUser.id).eq('task_date', todayStr).eq('is_completed', false);
            
        if (unfinishedTasks && unfinishedTasks.length > 0) {
            // Menampilkan pop-up peringatan, bukan error yang memblokir
            const lanjutPulang = confirm("Masih ada tugas yang belum ditandai selesai hari ini. Apakah Anda yakin tetap ingin absen pulang?");
            
            if (!lanjutPulang) {
                // Jika karyawan memilih "Batal" (Cancel)
                switchAppTab('tasks'); 
                return; 
            }
            // Jika memilih "OK", proses akan lanjut ke pengambilan foto ke bawah
        }
        // --- AKHIR VALIDASI TUGAS ---

        const imageBlob = await startCountdownAndSnap();
        if (!imageBlob) return; 

        await withLoading('btn-check-out', 'Menyimpan...', async () => {
            const time = new Date().toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':');
            await apiService.checkOut(code, time);
            
            sebutkanNama(`Terima kasih, ${username}, hati-hati di jalan.`);
            showToast("Berhasil Keluar!", `Terima kasih atas kerja keras Anda hari ini. Waktu: ${time}`, "success");
            
            UI.el('employee-code-input').value = "";
            UI.el('employee-resolved-name').textContent = "Silakan masukkan 6 digit kode Anda...";
            UI.el('employee-resolved-name').className = "mt-3 text-sm text-slate-500 font-medium";
            
            UI.hide('btn-check-out');
            
            await refreshDashboardData();
            sendTelegramNotification(name, "Absen Pulang", imageBlob);
            if (currentUser) loadCalendarData(currentUser); 
            checkLoginState(true); 
        });
    };

    function introduceLogoutFeature() {
        if (localStorage.getItem('logout_intro_shown')) return;
        const btnLogout = UI.el('btn-logout');
        if (!btnLogout || btnLogout.classList.contains('hidden')) return;

        btnLogout.classList.add('relative', 'ring-2', 'ring-rose-400', 'ring-offset-2', 'bg-rose-50');
        const notifDot = document.createElement('span');
        notifDot.id = 'logout-notif-dot';
        notifDot.className = 'absolute -top-1.5 -right-1.5 flex h-4 w-4 z-50';
        notifDot.innerHTML = `
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-4 w-4 bg-rose-500 border-2 border-white shadow-sm"></span>
        `;
        btnLogout.appendChild(notifDot);

        const tooltip = document.createElement('div');
        tooltip.id = 'logout-tooltip';
        tooltip.className = 'fixed top-16 right-4 sm:right-6 bg-blue-600 text-white p-4 rounded-xl shadow-2xl z-[100] w-72 transition-all duration-500 transform opacity-0 translate-y-2 pointer-events-auto';
        tooltip.innerHTML = `
            <div class="relative">
                <div class="absolute -top-6 right-2 sm:right-4 border-8 border-transparent border-b-blue-600"></div>
                <h4 class="font-bold text-sm mb-1 flex items-center gap-2">
                    <i class="fa-solid fa-bell text-yellow-300"></i> Info Penting
                </h4>
                <p class="text-xs text-blue-100 mb-4 leading-relaxed">
                 Tombol <b>Logout</b> ini digunakan jika Anda ingin keluar dari akun.
                </p>
                <button id="btn-close-tooltip" class="w-full bg-white text-blue-700 hover:bg-slate-100 text-xs font-bold py-2 rounded-lg transition-colors shadow-sm active:scale-95 cursor-pointer">
                    Oke, Saya Mengerti
                </button>
            </div>
        `;
        document.body.appendChild(tooltip);

        requestAnimationFrame(() => {
            setTimeout(() => {
                tooltip.classList.remove('opacity-0', 'translate-y-2');
                tooltip.classList.add('opacity-100', 'translate-y-0');
            }, 50);
        });

        const closeBtn = tooltip.querySelector('#btn-close-tooltip');
        closeBtn.onclick = () => {
            tooltip.classList.remove('opacity-100', 'translate-y-0');
            tooltip.classList.add('opacity-0', 'translate-y-2');
            btnLogout.classList.remove('relative', 'ring-2', 'ring-rose-400', 'ring-offset-2', 'bg-rose-50');
            const dot = UI.el('logout-notif-dot');
            if (dot) dot.remove();
            localStorage.setItem('logout_intro_shown', 'true');
            setTimeout(() => tooltip.remove(), 300);
        };
    }

async function checkLoginState(isAfterLogout = false) {
        const isAppMode = window.matchMedia('(display-mode: standalone)').matches || 
            window.matchMedia('(display-mode: fullscreen)').matches || window.matchMedia('(display-mode: minimal-ui)').matches || 
            window.navigator.standalone === true || document.referrer.includes('android-app://') || window.location.search.includes('mode=pwa');

       if (currentUser) {
    const isWaMissingInCache = !currentUser.wa_number || currentUser.wa_number.trim() === "";

    // Jika cache lokal sudah punya data user & nomor WA, langsung tampilkan UI login agar tidak berkedip
   if (!isWaMissingInCache) {
    UI.hide('manual-input-section');
    UI.toggleFlex('logged-in-section', true);
    UI.hide('btn-login-modal');
    UI.show('btn-logout');
    setProfileLoading(true); // Tampilkan skeleton selama proses verifikasi & load data
    UI.show('profile-admin-container');
    UI.toggleFlex('app-tabs-container', true);
    UI.el('welcome-message').textContent = `Halo, ${currentUser.name}!`;
}

    // Validasi ke database tetap berjalan
    if (!sessionStorage.getItem('app_unlocked') || isWaMissingInCache) {
        try {
            const { data: dbUser, error } = await supabaseClient
                .from('employees')
                .select('wa_number')
                .eq('code', currentUser.code)
                .single();
            if (error) throw error;

            if (dbUser && dbUser.wa_number) {
                sessionStorage.setItem('app_unlocked', 'true');
                currentUser.wa_number = dbUser.wa_number;
                localStorage.setItem('attendance_user', JSON.stringify(currentUser));
            } else {
                // Jika di database WA kosong, sembunyikan kembali UI dan kunci dengan modal OTP
                sessionStorage.removeItem('app_unlocked');
                UI.hide('manual-input-section');
                UI.toggleFlex('logged-in-section', false);
                UI.hide('profile-admin-container');
                UI.toggleFlex('app-tabs-container', false);
                if (typeof startWaOtpVerification === "function") startWaOtpVerification();
                return;
            }
        } catch (error) {
            sessionStorage.removeItem('app_unlocked');
            UI.toggleFlex('logged-in-section', false);
            UI.hide('profile-admin-container');
            UI.toggleFlex('app-tabs-container', false);
            if (typeof startWaOtpVerification === "function") startWaOtpVerification();
            return;
        }
    }

    // --- Lanjutkan inisialisasi dashboard & cek status absen ---
    UI.hide('manual-input-section');
    UI.toggleFlex('logged-in-section', true);
    UI.hide('btn-login-modal');
    UI.show('btn-logout');
    
    const loginModal = UI.el('login-modal');
    loginModal.classList.add('opacity-0');
    UI.hide('login-modal');

    UI.show('profile-admin-container');
    UI.toggleFlex('app-tabs-container', true);
    
    const storedSlips = JSON.parse(localStorage.getItem('attendance_slips') || '[]');
    initDashboard(currentUser, storedSlips);

            initRealtimeTasks(currentUser);

            UI.el('welcome-message').textContent = `Halo, ${currentUser.name}!`;
            
            const today = getLocalDateString();
            const { data: record } = await supabaseClient.from('attendance').select('*').eq('employeeCode', currentUser.code).eq('date', today).maybeSingle();

            UI.hide('btn-auto-check-in'); UI.hide('btn-check-out');

            if (!record) {
                UI.el('attendance-status-text').innerHTML = `<span class="text-amber-500"><i class="fa-solid fa-circle-exclamation"></i> Anda belum absen masuk hari ini.</span>`;
                UI.show('btn-auto-check-in');

                if (!localStorage.getItem('logout_intro_shown')) setTimeout(() => introduceLogoutFeature(), 300);
                else {
                    if (!isAutoCheckInRunning) {
                        isAutoCheckInRunning = true; 
                        let checkAttempts = 0; const maxAttempts = 25; 
                        const checkCameraInterval = setInterval(() => {
                            const videoEl = UI.el('camera-stream');
                            if (videoEl && videoEl.srcObject && videoEl.srcObject.getVideoTracks().length > 0) {
                                clearInterval(checkCameraInterval);
                                const autoBtn = UI.el('btn-auto-check-in');
                                if (autoBtn) autoBtn.click();
                            } else {
                                checkAttempts++;
                                if (checkAttempts >= maxAttempts) { clearInterval(checkCameraInterval); isAutoCheckInRunning = false; }
                            }
                        }, 200);
                    }
                }
            } else if (!record.checkOut || record.checkOut === '--') {
                isAutoCheckInRunning = false; 
                UI.el('attendance-status-text').innerHTML = `<span class="text-emerald-500"><i class="fa-solid fa-clock"></i> Anda sudah absen masuk pada ${record.checkIn}.</span>`;
                
                const btnCheckOut = UI.el('btn-check-out');
                UI.show('btn-check-out');
                btnCheckOut.dataset.code = currentUser.code;
                btnCheckOut.dataset.username = currentUser.username;
                btnCheckOut.dataset.name = currentUser.name;
                setTimeout(() => introduceLogoutFeature(), 300);
            } else {
                isAutoCheckInRunning = false; 
                UI.el('attendance-status-text').innerHTML = `<span class="text-blue-500"><i class="fa-solid fa-circle-check"></i> Absensi hari ini telah selesai.</span>`;
                setTimeout(() => introduceLogoutFeature(), 300);
            }
            introduceNewTabs();
    } else {
            UI.toggleFlex('logged-in-section', false);
            UI.show('btn-login-modal'); UI.hide('btn-logout');
            UI.hide('btn-auto-check-in'); UI.hide('btn-check-out');
            UI.hide('profile-admin-container');
            UI.toggleFlex('app-tabs-container', false);
            
            // GANTI switchAppTab('absensi'); menjadi:
            turnOffCamera(); 

            // Selalu sembunyikan mode manual dan paksa tampilkan modal login
            UI.hide('manual-input-section'); 
            const loginModal = UI.el('login-modal');
            UI.show('login-modal');
            setTimeout(() => loginModal.classList.remove('opacity-0'), 10);
            UI.hide('btn-close-login');
        }
    }

    UI.el('btn-login-modal').onclick = () => {
        UI.show('login-modal');
        setTimeout(() => UI.el('login-modal').classList.remove('opacity-0'), 10);
    };
    
    UI.el('btn-close-login').onclick = () => {
        UI.el('login-modal').classList.add('opacity-0');
        setTimeout(() => UI.hide('login-modal'), 300);
    };

    UI.el('btn-submit-login').onclick = async () => {
        const userIn = UI.el('login-username').value.trim();
        const passIn = UI.el('login-password').value.trim();
        
        await withLoading('btn-submit-login', 'Loading...', async () => {
            const res = await apiService.loginUser(userIn, passIn);
            if (res.success) {
                currentUser = res.user;
                localStorage.setItem('attendance_user', JSON.stringify(currentUser));
                
                try {
                    const { data: slips } = await supabaseClient.from('gaji').select('*').eq('noid', currentUser.code).order('id', { ascending: false });
                    localStorage.setItem('attendance_slips', JSON.stringify(slips || []));
                    initDashboard(currentUser, slips || []);
                } catch(e) {}
                
                showToast("Login Berhasil", `Selamat datang, ${currentUser.name}`, "success");
                UI.el('btn-close-login').click();
                UI.el('login-username').value = '';
                UI.el('login-password').value = '';
                checkLoginState();
            } else {
                showToast("Login Gagal", "Username atau password salah.", "error");
            }
        });
    };

    UI.el('btn-logout').onclick = () => {
        currentUser = null;
        localStorage.removeItem('attendance_user');
        localStorage.removeItem('attendance_slips');
        sessionStorage.removeItem('app_unlocked');
        showToast("Logout", "Anda telah berhasil keluar dari akun.", "info");
        
        removeRealtimeTasks();
        
        UI.el('slips-container').innerHTML = '';
        UI.el('calendarView').innerHTML = '';
        UI.el('attendanceSummary').innerText = '-';
        UI.el('diffHoursDisplay').innerText = '-';
        if (UI.el('lateDaysSummary')) UI.el('lateDaysSummary').innerText = '-';
        if (UI.el('lateDurationSummary')) UI.el('lateDurationSummary').innerText = '-';
        
        AppState.user = null; AppState.attendance = []; AppState.holidays.clear();
        AppState.admin.employees = {}; AppState.admin.attendance = [];
        
        checkLoginState(true); 
    };

    UI.el('btn-auto-check-in').onclick = async () => {
        const imageBlob = await startCountdownAndSnap();
        if (!imageBlob) return; 

        await withLoading('btn-auto-check-in', 'Menyimpan...', async () => {
            const time = new Date().toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':');
            await apiService.createRecord(currentUser.code, currentUser.name, time);
            await generateAndSendDailyTasks(currentUser);
            sebutkanNama(`Selamat bekerja, ${currentUser.username}`);
            showToast("Berhasil Masuk!", `Selamat bekerja. Waktu: ${time}`, "success");
            
            await refreshDashboardData();
            sendTelegramNotification(currentUser.name, "Absen Masuk", imageBlob); 
            if (currentUser) loadCalendarData(currentUser); 
            checkLoginState(); 
        });
    };

    function sebutkanNama(teks) {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel(); 
            const ucapan = new SpeechSynthesisUtterance(teks);
            ucapan.lang = 'id-ID'; ucapan.rate = 0.9; ucapan.pitch = 1.0;    
            window.speechSynthesis.speak(ucapan);
        }
    }

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.log('SW err: ', err)));
    }
