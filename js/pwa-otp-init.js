    // PWA Mandatory Screen Logic
    let deferredPrompt;
    function showMandatoryScreen(type) {
        const videoEl = UI.el('camera-stream');
        if (videoEl && videoEl.srcObject) videoEl.srcObject.getTracks().forEach(track => track.stop());
        let existing = UI.el('pwa-mandatory-overlay'); if (existing) existing.remove();
        
        const overlay = document.createElement('div'); overlay.id = 'pwa-mandatory-overlay';
        overlay.className = "fixed inset-0 bg-slate-900 z-[9999] flex flex-col items-center justify-center p-6 text-center animate-fade-in overflow-y-auto";

        let content = '', reasonFormUI = `
            <div id="install-reason-ui" class="hidden flex-col items-center w-full max-w-xs mt-8">
                <div class="w-16 h-16 bg-blue-900/50 rounded-full flex items-center justify-center border-2 border-blue-500 mb-4"><i class="fa-solid fa-comment-dots text-2xl text-blue-400"></i></div>
                <h3 class="text-xl font-bold text-white mb-2">Kendala Instalasi</h3>
                <textarea id="skip-reason-input" rows="3" class="w-full rounded-xl p-3 bg-slate-800 text-white text-sm mb-4" placeholder="Alasan..."></textarea>
                <button id="btn-submit-reason" class="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl flex justify-center items-center gap-2">Kirim & Buka Aplikasi</button>
                <button id="btn-cancel-skip" class="mt-4 text-slate-400 text-sm hover:text-white p-2">Kembali</button>
            </div>`;

        if (type === 'android_install') {
            content = `
                <div id="install-default-ui" class="flex flex-col items-center w-full">
                    <div class="w-24 h-24 bg-emerald-900/50 rounded-full flex items-center justify-center border-4 border-emerald-500 mb-6"><i class="fa-solid fa-download text-4xl text-emerald-400"></i></div>
                    <h2 class="text-2xl font-bold text-white mb-3">Wajib Instal Aplikasi</h2>
                    <button id="btn-force-install" class="px-8 py-4 bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center gap-3 w-full max-w-xs text-lg mb-2"><i class="fa-solid fa-cloud-arrow-down"></i> Instal Sekarang</button>
                    <button id="btn-skip-install" class="mt-4 text-slate-400 text-sm underline p-2">Kendala instalasi</button>
                </div> ${reasonFormUI}`;
        } else if (type === 'ios_install') {
            content = `
                <div id="install-default-ui" class="flex flex-col items-center w-full">
                    <div class="w-24 h-24 bg-blue-900/50 rounded-full flex items-center justify-center border-4 border-blue-500 mb-6"><i class="fa-brands fa-apple text-4xl text-blue-400"></i></div>
                    <h2 class="text-2xl font-bold text-white mb-3">Wajib Instal (iOS)</h2>
                    <div class="bg-slate-800/80 p-5 rounded-xl border border-slate-700 max-w-sm mb-4 text-slate-300 text-sm text-left">Gunakan opsi <b>Add to Home Screen</b> di Safari.</div>
                    <button id="btn-skip-install" class="mt-2 text-slate-400 text-sm underline p-2">Kendala instalasi</button>
                </div> ${reasonFormUI}`;
        } else if (type === 'blocked') {
            content = `<div class="flex flex-col items-center w-full"><div class="w-24 h-24 bg-rose-900/50 rounded-full flex items-center justify-center border-4 border-rose-500 mb-6"><i class="fa-solid fa-ban text-4xl text-rose-500"></i></div><h2 class="text-2xl font-bold text-white mb-3">Akses Diblokir</h2><p class="text-slate-300 mb-8 max-w-sm">Tutup web dan buka aplikasi dari Layar Utama HP Anda.</p></div>`;
        } else if (type === 'installing') {
            content = `<div class="flex flex-col items-center w-full"><div class="w-24 h-24 bg-emerald-900/30 rounded-full flex items-center justify-center border-4 border-emerald-500 mx-auto mb-6"><i class="fa-solid fa-mobile-screen-button text-4xl text-emerald-400 animate-bounce"></i></div><h2 class="text-2xl font-bold text-emerald-400 mb-3 animate-pulse">Proses Instalasi...</h2></div>`;
        }
        overlay.innerHTML = content; document.body.appendChild(overlay);

        if (UI.el('btn-force-install')) UI.el('btn-force-install').onclick = async () => { if (deferredPrompt) { deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; if (outcome === 'accepted') showMandatoryScreen('installing'); deferredPrompt = null; } };
        if (UI.el('btn-skip-install')) UI.el('btn-skip-install').onclick = () => { UI.hide('install-default-ui'); UI.toggleFlex('install-reason-ui', true); };
        if (UI.el('btn-cancel-skip')) UI.el('btn-cancel-skip').onclick = () => { UI.toggleFlex('install-reason-ui', false); UI.show('install-default-ui'); };
        if (UI.el('btn-submit-reason')) {
            UI.el('btn-submit-reason').onclick = () => {
                const r = UI.el('skip-reason-input').value.trim();
                if (!r) { alert("Harap isi kendala Anda."); return; }
                sessionStorage.setItem('skip_install_allowed', 'true'); sessionStorage.setItem('skip_install_reason', r);
                overlay.remove(); initCamera(); showToast("Akses Diizinkan", "Kendala dilampirkan ke admin.", "info");
            };
        }
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || window.navigator.standalone === true || window.location.search.includes('mode=pwa');
    if (!isStandalone && isMobileDevice && sessionStorage.getItem('skip_install_allowed') !== 'true') {
        if (isIOS) showMandatoryScreen('ios_install');
        else {
            let promptFired = false;
            window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; promptFired = true; showMandatoryScreen('android_install'); });
            setTimeout(() => { if (!promptFired) showMandatoryScreen('blocked'); }, 1500);
        }
    }
    window.addEventListener('appinstalled', () => showMandatoryScreen('installing'));

// --- SISTEM VERIFIKASI WA & OTP AKSES APLIKASI ---
    window.startWaOtpVerification = function(isUpdate = false) {
        pendingWaNumber = ""; // Reset variabel
        UI.show('wa-otp-modal');
        
        if (isUpdate || !currentUser.wa_number || currentUser.wa_number.trim() === "") { 
            UI.show('step-input-wa'); 
            UI.hide('step-verify-otp'); 
            UI.el('input-wa-number').value = "";
            
            // Sesuaikan teks info berdasarkan kondisinya
            const infoBox = UI.el('step-input-wa').querySelector('.bg-blue-50');
            if(infoBox) {
                infoBox.innerHTML = isUpdate 
                    ? "Silakan masukkan nomor WhatsApp baru Anda. Kode OTP akan dikirim ke nomor ini."
                    : "Nomor WhatsApp Anda belum terdaftar. Silakan masukkan nomor WA aktif untuk menerima kode akses.";
            }
        } else { 
            UI.hide('step-input-wa'); 
            UI.show('step-verify-otp'); 
            sendAppOtp(); 
        }
    };

    async function saveWaNumber(e) {
        e.preventDefault();
        let waNumber = UI.el('input-wa-number').value.trim();
        if (waNumber.startsWith('0')) waNumber = '62' + waNumber.substring(1);

        // HANYA simpan di variabel sementara, JANGAN panggil Supabase dulu
        pendingWaNumber = waNumber; 
        
        UI.hide('step-input-wa'); 
        UI.show('step-verify-otp'); 
        sendAppOtp();
    }

    window.sendAppOtp = async function() {
        // Prioritaskan nomor baru jika sedang update, jika tidak pakai nomor existing
        const targetNumber = pendingWaNumber || currentUser.wa_number;
        
        appOtpCode = Math.floor(100000 + Math.random() * 900000).toString();
        appOtpTimestamp = Date.now();
        const waText = `*KODE AKSES APLIKASI ${ACTIVE_TENANT.upperName}*\n\nHalo ${currentUser.name},\nKode OTP Anda adalah: *${appOtpCode}*\n\n_Catatan: Kode ini hanya berlaku 5 menit._`;
        
        try {
            await fetch('https://api.fonnte.com/send', {
                method: 'POST', headers: { 'Authorization': 'AiHV4a6BXReg6pGaariC', 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ target: targetNumber, message: waText })
            });

            UI.el('app-otp-info').innerHTML = `Kode OTP dikirim ke WA <b>${maskPhoneNumber(targetNumber)}</b>.<br><span class="block mt-1.5 pt-1.5 border-t border-emerald-200/60 text-[10px] text-emerald-700">Pengirim: <b class="text-xs">6285756816217</b></span>`;
            UI.el('input-app-otp').value = "";
            
            if (appOtpInterval) clearInterval(appOtpInterval);
            appOtpInterval = startOtpTimer('app-otp-timer', 'btn-verify-otp', appOtpTimestamp);
        } catch (error) { alert("Gagal mengirim pesan. Pastikan koneksi stabil."); }
    };

    async function verifyAppOtp(e) {
        e.preventDefault();
        if (Date.now() - appOtpTimestamp > (5 * 60 * 1000)) { alert("Kode OTP kedaluwarsa."); return; }

        if (UI.el('input-app-otp').value.trim() === appOtpCode) {
            if (appOtpInterval) clearInterval(appOtpInterval);
            
            // JIKA ada nomor pending (sedang tambah baru/ubah nomor), SIMPAN ke database sekarang
            if (pendingWaNumber) {
                await withLoading('btn-verify-otp', 'Menyimpan...', async () => {
                    const { error } = await supabaseClient.from('employees').update({ wa_number: pendingWaNumber }).eq('code', currentUser.code);
                    if (error) { alert("Gagal menyimpan nomor WA: " + error.message); return; }
                    
                    currentUser.wa_number = pendingWaNumber; 
                    localStorage.setItem('attendance_user', JSON.stringify(currentUser));
                    pendingWaNumber = ""; // Reset
                    
                    finalizeAppVerification("Nomor WA berhasil diverifikasi dan disimpan.");
                });
            } else {
                // Kasus verifikasi OTP saat login biasa (sudah ada nomor)
                finalizeAppVerification("Verifikasi berhasil.");
            }
        } else {
            alert("Kode OTP salah!");
        }
    }

    function finalizeAppVerification(successMsg) {
        sessionStorage.setItem('app_unlocked', 'true');
        UI.hide('wa-otp-modal');
        showToast("Akses Diberikan", successMsg, "success");
        checkLoginState();
    }

    UI.el('btn-cancel-login-otp').onclick = () => { 
        UI.hide('wa-otp-modal'); 
        if (appOtpInterval) clearInterval(appOtpInterval); 
        pendingWaNumber = "";
        UI.el('btn-logout').click(); 
    };
 
// --- FITUR TOUR/ONBOARDING TAB BARU ---
    window.showTabTooltip = function(step) {
        let tooltip = UI.el('tabs-tooltip');
        // Buat elemen tooltip jika belum ada
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'tabs-tooltip';
            tooltip.className = 'fixed bg-blue-600 text-white p-4 rounded-xl shadow-2xl z-[100] w-[280px] sm:w-72 transition-all duration-300 transform opacity-0 translate-y-4 pointer-events-auto';
            document.body.appendChild(tooltip);
        }

        const btnTasks = UI.el('btn-tab-tasks');
        const btnCalendar = UI.el('btn-tab-calendar');
        const btnSlips = UI.el('btn-tab-slips');
        
        // Tentukan tombol mana yang disorot berdasarkan step
        let targetBtn;
        if (step === 1) targetBtn = btnTasks;
        else if (step === 2) targetBtn = btnCalendar;
        else if (step === 3) targetBtn = btnSlips;
        
        if (!targetBtn) return;

        // Tentukan Konten Tooltip berdasarkan Langkah (Step)
        if (step === 1) {
            tooltip.innerHTML = `
                <div class="relative">
                    <div class="absolute -top-6 left-1/2 -translate-x-1/2 border-8 border-transparent border-b-blue-600"></div>
                    <h4 class="font-bold text-sm mb-1 flex items-center gap-2">
                        <i class="fa-solid fa-list-check text-yellow-300"></i> Fitur Baru!
                    </h4>
                    <p class="text-xs text-blue-100 mb-4 leading-relaxed">
                        <b>Daftar Tugas:</b> Pantau dan selesaikan tugas harian Anda langsung dari sini.
                    </p>
                    <button id="btn-next-tab-tooltip" class="w-full bg-white text-blue-700 hover:bg-slate-100 text-xs font-bold py-2 rounded-lg transition-colors shadow-sm cursor-pointer">
                        Buka Tugas & Lanjut
                    </button>
                </div>
            `;
        } else if (step === 2) {
            tooltip.innerHTML = `
                <div class="relative">
                    <div class="absolute -top-6 left-1/2 -translate-x-1/2 border-8 border-transparent border-b-blue-600"></div>
                    <h4 class="font-bold text-sm mb-1 flex items-center gap-2">
                        <i class="fa-solid fa-calendar-days text-yellow-300"></i> Info Absensi
                    </h4>
                    <p class="text-xs text-blue-100 mb-4 leading-relaxed">
                        <b>Kalender Absensi:</b> Cek riwayat kehadiran dan selisih jam kerja Anda dengan lebih mudah.
                    </p>
                    <button id="btn-next-tab-tooltip" class="w-full bg-white text-blue-700 hover:bg-slate-100 text-xs font-bold py-2 rounded-lg transition-colors shadow-sm cursor-pointer">
                        Buka Kalender & Lanjut
                    </button>
                </div>
            `;
        } else if (step === 3) {
            tooltip.innerHTML = `
                <div class="relative">
                    <div class="absolute -top-6 left-1/2 -translate-x-1/2 border-8 border-transparent border-b-blue-600"></div>
                    <h4 class="font-bold text-sm mb-1 flex items-center gap-2">
                        <i class="fa-solid fa-receipt text-yellow-300"></i> Transparansi
                    </h4>
                    <p class="text-xs text-blue-100 mb-4 leading-relaxed">
                        <b>Slip Gaji:</b> Pantau riwayat slip gaji bulanan Anda secara langsung.
                    </p>
                    <button id="btn-finish-tab-tooltip" class="w-full bg-white text-blue-700 hover:bg-slate-100 text-xs font-bold py-2 rounded-lg transition-colors shadow-sm cursor-pointer">
                        Buka Slip & Selesai
                    </button>
                </div>
            `;
        }

        // Hitung Posisi Tooltip agar tepat berada di bawah tombol tab yang bersangkutan
        const rect = targetBtn.getBoundingClientRect();
        tooltip.style.top = (rect.bottom + 12) + 'px'; 
        
        let leftPos = rect.left + (rect.width / 2) - 140; // 140 adalah setengah dari lebar tooltip (280px)
        if (leftPos < 10) leftPos = 10; // Cegah terpotong di kiri layar
        if (leftPos + 280 > window.innerWidth) leftPos = window.innerWidth - 290; // Cegah terpotong di kanan layar
        tooltip.style.left = leftPos + 'px';

        // Berikan Indikator Titik Berkedip (Ping Dot) pada tab yang sedang disorot
        let dot = UI.el('tab-notif-dot');
        if (dot) dot.remove();
        
        targetBtn.classList.add('relative');
        dot = document.createElement('span');
        dot.id = 'tab-notif-dot';
        dot.className = 'absolute top-1 right-2 sm:right-4 flex h-3 w-3 z-50';
        dot.innerHTML = `
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-3 w-3 bg-amber-500 border border-white shadow-sm"></span>
        `;
        targetBtn.appendChild(dot);

        // Munculkan Tooltip dengan animasi transisi
        requestAnimationFrame(() => {
            setTimeout(() => {
                tooltip.classList.remove('opacity-0', 'translate-y-4');
                tooltip.classList.add('opacity-100', 'translate-y-0');
            }, 50);
        });

        // Tangani Aksi Tombol di dalam Tooltip
        if (step === 1 || step === 2) {
            document.getElementById('btn-next-tab-tooltip').onclick = () => {
                dot.remove();
                tooltip.classList.remove('opacity-100', 'translate-y-0');
                tooltip.classList.add('opacity-0', 'translate-y-4');
                
                // Pindah tab secara otomatis berdasarkan step saat ini, lalu tampilkan tooltip selanjutnya
                setTimeout(() => {
                    if (step === 1) {
                        switchAppTab('tasks');
                        showTabTooltip(2);
                    } else {
                        switchAppTab('calendar');
                        showTabTooltip(3);
                    }
                }, 300);
            };
        } else if (step === 3) {
            document.getElementById('btn-finish-tab-tooltip').onclick = () => {
                dot.remove();
                switchAppTab('slips'); // Pindah ke tab slip gaji di akhir
                
                // Simpan data di local storage menggunakan key baru (v2) agar user lama tetap melihat fitur tugas
                localStorage.setItem('new_tabs_intro_shown_v2', 'true');
                
                // Hilangkan tooltip
                tooltip.classList.remove('opacity-100', 'translate-y-0');
                tooltip.classList.add('opacity-0', 'translate-y-4');
                setTimeout(() => tooltip.remove(), 300);
            };
        }
    };

    window.introduceNewTabs = function() {
        // Cek key v2 agar tooltip fitur tugas tetap muncul bagi user yang sudah melihat versi lama
        if (localStorage.getItem('new_tabs_intro_shown_v2')) return;
        
        const tabsContainer = UI.el('app-tabs-container');
        if (!tabsContainer || tabsContainer.classList.contains('hidden')) return;

        // Tunggu 1,5 detik setelah login agar UI stabil, baru munculkan tooltip Tugas (Step 1)
        setTimeout(() => {
            showTabTooltip(1);
        }, 1500);
    };
    // --- AKHIR FITUR TOUR/ONBOARDING TAB BARU ---

    checkLoginState();

document.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') lucide.createIcons();
    initClock(); 
    initCamera(); 
    initLocation(); 
    refreshDashboardData();
        
        const inputKode = UI.el('employee-code-input');
        if (inputKode) inputKode.addEventListener('focus', () => setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 300));
        
        document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') turnOffCamera(); 
    else if (document.visibilityState === 'visible') { const c = UI.el('tab-content-absensi'); if (c && !c.classList.contains('hidden')) initCamera(); }
});
window.addEventListener('beforeunload', () => turnOffCamera());
    });
