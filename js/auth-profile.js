    function openForgotPassword() {
        UI.hide('login-modal');
        UI.show('forgot-password-modal');
        UI.show('fp-state-1');
        UI.hide('fp-state-wa');
        UI.hide('fp-state-2');
        UI.el('fp-username').value = "";
        UI.hide('fp-error');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

  function closeForgotPassword() {
        UI.hide('forgot-password-modal');
        UI.show('login-modal');
        if (otpCountdownInterval) clearInterval(otpCountdownInterval);
        tempFpWaNumber = null; // Tambahkan ini agar nomor yang batal tersimpan terhapus
    }

    function maskPhoneNumber(phone) {
        if (!phone || phone.length < 4) return "xxxxxxxxxxx17"; 
        return 'x'.repeat(phone.length - 2) + phone.slice(-2);
    }

    async function sendOtpAction(e) {
        e.preventDefault();
        const username = UI.el('fp-username').value.trim();
        UI.hide('fp-error');

        await withLoading('btn-send-otp', 'Mencari...', async () => {
            const { data, error } = await supabaseClient.from('employees').select('*').or(`username.ilike.${username},name.ilike.${username}`);
            if (error || !data || data.length === 0) {
                UI.el('fp-error').innerText = "Username atau Nama tidak ditemukan.";
                UI.show('fp-error'); return;
            }
            tempOtpUser = data[0];
            if (!tempOtpUser.wa_number) {
                UI.hide('fp-state-1'); UI.show('fp-state-wa');
            } else await processSendFpOtp(tempOtpUser.wa_number);
        });
    }

  async function saveWaAndSendOtp(e) {
        e.preventDefault();
        let waNumber = UI.el('fp-input-wa').value.trim();
        if (waNumber.startsWith('0')) waNumber = '62' + waNumber.substring(1);

        // HANYA simpan di variabel sementara, JANGAN panggil Supabase dulu
        tempFpWaNumber = waNumber;

        await withLoading('btn-fp-save-wa', 'Mengirim OTP...', async () => {
            await processSendFpOtp(waNumber);
        });
    }

    async function processSendFpOtp(waNumber) {
        tempOtpCode = Math.floor(100000 + Math.random() * 900000).toString();
        tempOtpTimestamp = Date.now();

        const waText = `*KODE OTP APLIKASI ${ACTIVE_TENANT.upperName}*\n\nHalo ${tempOtpUser.name},\nKode OTP Anda untuk reset password adalah: *${tempOtpCode}*\n\n_Catatan: Kode ini hanya berlaku selama 5 menit._`;
        const fonnteToken = 'AiHV4a6BXReg6pGaariC';

        await fetch('https://api.fonnte.com/send', {
            method: 'POST',
            headers: { 'Authorization': fonnteToken, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ target: waNumber, message: waText })
        });

        UI.el('otp-info-text').innerHTML = `Kode OTP dikirim menggunakan sistem ke nomor Anda "${maskPhoneNumber(waNumber)}".<br><span class="block mt-1.5 pt-1.5 border-t border-emerald-200/60 text-[10px] text-emerald-700">Silakan cek pesan WA dari nomor pengirim:<br><b class="text-xs">6285756816217</b></span>`;
        
        UI.hide('fp-state-1'); UI.hide('fp-state-wa'); UI.show('fp-state-2');
        if (otpCountdownInterval) clearInterval(otpCountdownInterval);
        otpCountdownInterval = startOtpTimer('otp-timer', 'btn-reset-pass', tempOtpTimestamp);
    }

 async function verifyAndResetPassword(e) {
        e.preventDefault();
        const otpInput = UI.el('fp-otp').value.trim();
        const newPass = UI.el('fp-new-pass').value.trim();
        const confirmPass = UI.el('fp-confirm-pass').value.trim();
        
        if (Date.now() - tempOtpTimestamp > (5 * 60 * 1000)) { alert("Kode OTP sudah kedaluwarsa!"); return; }
        if (otpInput !== tempOtpCode) { alert("Gagal: Kode OTP yang Anda masukkan salah!"); return; }
        if (newPass !== confirmPass) { alert("Gagal: Password baru dan konfirmasi tidak cocok!"); return; }

        await withLoading('btn-reset-pass', 'Menyimpan...', async () => {
            // Siapkan data yang akan diupdate (Password)
            let updateData = { password: newPass };
            
            // Jika ada nomor WA yang tertunda (user baru memasukkan WA), ikut sertakan untuk disimpan
            if (tempFpWaNumber) {
                updateData.wa_number = tempFpWaNumber;
            }

            // Simpan ke database Supabase
            const { error } = await supabaseClient.from('employees').update(updateData).eq('code', tempOtpUser.code);
            if (error) { alert("Terjadi kesalahan sistem: " + error.message); return; }
            
            // Update cache lokal sementara agar proses login otomatis berhasil mulus
            if (tempFpWaNumber) {
                tempOtpUser.wa_number = tempFpWaNumber;
            }
            
            showToast("Sukses!", "Password berhasil direset. Melakukan login otomatis...", "success");
            
            const res = await apiService.loginUser(tempOtpUser.username, newPass);
            if (res.success) {
                currentUser = res.user;
                localStorage.setItem('attendance_user', JSON.stringify(currentUser));
                try {
                    const { data: slips } = await supabaseClient.from('gaji').select('*').eq('noid', currentUser.code).order('id', { ascending: false });
                    localStorage.setItem('attendance_slips', JSON.stringify(slips || []));
                    initDashboard(currentUser, slips || []);
                } catch(e) {}
                
                closeForgotPassword();
                checkLoginState();
            } else {
                alert("Password berhasil diubah, namun gagal login otomatis. Silakan login manual.");
                closeForgotPassword();
            }
        });
    }

   // Profil dan Settings
    function openEditModal() {
        const sessionData = localStorage.getItem("attendance_user");
        if (sessionData) {
            const sessionUser = JSON.parse(sessionData);
            UI.el('new-username').value = sessionUser.username || sessionUser.name;
            UI.el('new-password').value = ""; UI.el('confirm-new-password').value = ""; 
            
            // Tampilkan nomor WA yang saat ini tersimpan (disamarkan)
            if(UI.el('current-wa-display')) {
                UI.el('current-wa-display').innerText = sessionUser.wa_number ? maskPhoneNumber(sessionUser.wa_number) : "Belum Diatur";
            }
        }
        UI.show('edit-profile-modal');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // Fungsi untuk memicu perubahan WA dari modal profil
    window.initiateChangeWA = function() {
        closeEditModal(); 
        startWaOtpVerification(true); // Panggil modal verifikasi dengan status update = true
    };

    function closeEditModal() { UI.hide('edit-profile-modal'); }

    UI.el('edit-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newUsername = UI.el('new-username').value.trim();
        const newPassword = UI.el('new-password').value.trim();
        if (newPassword !== "" && newPassword !== UI.el('confirm-new-password').value.trim()) { alert("Gagal: Password baru dan konfirmasi tidak cocok!"); return; }

        const sessionUser = JSON.parse(localStorage.getItem("attendance_user") || 'null');
        if (!sessionUser) return;

        await withLoading('btn-save-profile', 'Menyimpan...', async () => {
            let updateData = { username: newUsername };
            if (newPassword !== "") updateData.password = newPassword; 
            const { data, error } = await supabaseClient.from('employees').update(updateData).eq('code', sessionUser.code).select();
            
            if (error) { alert("Gagal memperbarui profil."); return; }
            if (data && data.length > 0) {
                currentUser = data[0];
                localStorage.setItem("attendance_user", JSON.stringify(currentUser));
                UI.el('profile-nama').innerText = currentUser.name || currentUser.username;
                alert("Profil berhasil diperbarui!");
                closeEditModal();
            }
        });
    });
