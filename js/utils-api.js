    // Utilities
    function getLocalDateString() { 
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; 
    }
    function formatDate(date) { return date; }
    function cleanTime(time) { return time ? time : "--"; }

    function formatRupiah(number) {
        if (isNaN(number) || number === null || number === "") return "Rp 0";
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(number);
    }
    
    function formatPeriod(dateString) {
        if (!dateString) return "-";
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString; 
        const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
        return `${months[date.getMonth()].toUpperCase()} ${date.getFullYear()}`;
    }

    function hitungDurasiDecimal(jamMasuk, jamKeluar) {
        const [h1, m1] = jamMasuk.split(':').map(Number);
        const [h2, m2] = jamKeluar.split(':').map(Number);
        if(isNaN(h1) || isNaN(h2)) return 0;
        let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
        if (diff < 0) diff += 24 * 60; 
        return diff / 60;
    }

    function parseStartDate(dateString) {
        if (dateString && dateString.includes('-')) {
            const [y, m, d] = dateString.split('-').map(Number);
            return new Date(Date.UTC(y, m - 1, d));
        }
        return new Date(Date.UTC(2024, 0, 1)); 
    }

    function getTodayDateString() {
        const tzOffset = (new Date()).getTimezoneOffset() * 60000;
        return (new Date(Date.now() - tzOffset)).toISOString().split('T')[0];
    }

    function showToast(title, message, type = 'success') {
        const container = UI.el('toast-container');
        const toast = document.createElement('div');
        let borderColor = type === 'success' ? 'border-emerald-500' : (type === 'error' ? 'border-rose-500' : 'border-blue-500');
        let icon = type === 'success' ? '<i class="fa-solid fa-circle-check text-emerald-500"></i>' : (type === 'error' ? '<i class="fa-solid fa-circle-exclamation text-rose-500"></i>' : '<i class="fa-solid fa-circle-info text-blue-500"></i>');

        toast.className = `p-4 mb-2 bg-white rounded-xl shadow-lg border-l-4 ${borderColor} transform transition-all duration-300 translate-x-full flex items-start gap-3 pointer-events-auto`;
        toast.innerHTML = `<div class="mt-1">${icon}</div><div><h4 class="font-bold text-slate-800 text-sm">${title}</h4><p class="text-xs text-slate-600 mt-0.5">${message}</p></div>`;
        
        container.appendChild(toast);
        requestAnimationFrame(() => setTimeout(() => toast.classList.remove('translate-x-full'), 10));
        setTimeout(() => {
            toast.classList.add('translate-x-full', 'opacity-0');
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

    function initClock() {
        function updateTime() {
            const now = new Date();
            if(UI.el('live-clock')) UI.el('live-clock').textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).replace(/\./g, ':');
            if(UI.el('live-date')) UI.el('live-date').textContent = now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
        updateTime();
        setInterval(updateTime, 1000);
    }

    const apiService = {
        async fetchAllEmployees() {
            const { data } = await supabaseClient.from('employees').select('*');
            return (data || []).filter(emp => emp.check_in_target && emp.check_out_target);
        },
        async loginUser(username, password) {
            const { data } = await supabaseClient.from('employees').select('*').ilike('username', username).eq('password', password).maybeSingle();
            if (!data) return { success: false };
            return { success: true, user: data };
        },
        async fetchAllRecords() {
            const today = getLocalDateString();
            const { data } = await supabaseClient.from('attendance').select('*').eq('date', today).order('checkIn', { ascending: false });
            return data || [];
        },
        async verifyEmployee(code) {
            const { data: user } = await supabaseClient.from('employees').select('*').eq('code', code).maybeSingle();
            if (!user) return { success: false, reason: 'not_found' };
            if (!user.check_in_target || !user.check_out_target) return { success: false, reason: 'no_schedule' };
            
            const today = getLocalDateString();
            const { data: record } = await supabaseClient.from('attendance').select('*').eq('employeeCode', code).eq('date', today).maybeSingle();
            return { success: true, user, record };
        },
        async createRecord(code, name, time) {
            const today = getLocalDateString();
            return await supabaseClient.from('attendance').insert([{ date: today, employeeCode: code, employeeName: name, checkIn: time }]);
        },
        async checkOut(code, time) {
            const today = getLocalDateString();
            return await supabaseClient.from('attendance').update({ checkOut: time }).eq('employeeCode', code).eq('date', today);
        }
    };

    async function getNotPresentEmployees() {
        if (masterEmployeeList.length === 0) masterEmployeeList = await apiService.fetchAllEmployees();
        const todayStr = getLocalDateString();
        const presentCodes = cachedRecords.filter(r => r.date === todayStr && r.checkIn && r.checkIn !== "--").map(r => r.employeeCode);
        return masterEmployeeList.filter(emp => !presentCodes.includes(emp.code));
    }

    async function sendTelegramNotification(employeeName, action, imageBlob = null) {
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return;
        const todayStr = getLocalDateString();
        const presentRecords = cachedRecords.filter(r => r.date === todayStr && r.checkIn && r.checkIn !== "--");
        
        const sedangBekerja = presentRecords.filter(r => !r.checkOut || r.checkOut === '--');
        const sudahPulang = presentRecords.filter(r => r.checkOut && r.checkOut !== '--');
        const belumHadir = await getNotPresentEmployees();

        const time = new Date().toLocaleTimeString('id-ID', { hour12: false }).replace(/\./g, ':');
        const date = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

        const headerEmoji = action === "Absen Masuk" ? "🟢" : "🔴";
        let message = `🔔 *NOTIFIKASI ${action.toUpperCase()}*\n📅 ${date} - ${time}\n\n${headerEmoji} *${employeeName}* baru saja melakukan *${action}*.\n\n`;

        let addressText = "Detail alamat sedang diproses / tidak tersedia.";
        if (userLocation.lat && userLocation.lng) {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${userLocation.lat}&lon=${userLocation.lng}`);
                const geoData = await res.json();
                if(geoData.display_name) addressText = geoData.display_name;
            } catch (e) {}
            message += `📍 *Lokasi Absen (GPS):*\n🏢 ${addressText}\n[Buka Titik di Google Maps](https://www.google.com/maps?q=${userLocation.lat},${userLocation.lng})\n\n`;
        } else {
            message += `📍 *Lokasi Absen (GPS):*\n_Lokasi tidak terdeteksi (Izin ditolak/GPS Mati)_\n\n`;
        }

        const skipReason = sessionStorage.getItem('skip_install_reason');
        if (skipReason) {
            message += `⚠️ *CATATAN PENGGUNAAN BROWSER:*\nKaryawan ini tidak menggunakan aplikasi karena:\n_"${skipReason}"_\n\n`;
            sessionStorage.removeItem('skip_install_reason');
        }

        message += `📊 *REKAP STATUS KARYAWAN SAAT INI:*\n\n💼 *SEDANG BEKERJA (${sedangBekerja.length}):*\n`;
        if(sedangBekerja.length > 0) sedangBekerja.forEach(emp => message += `- ${emp.employeeName} (Masuk: ${emp.checkIn})\n`);
        else message += `- Tidak ada\n`;
        
        message += `\n🏠 *SUDAH PULANG (${sudahPulang.length}):*\n`;
        if(sudahPulang.length > 0) sudahPulang.forEach(emp => message += `- ${emp.employeeName} (Keluar: ${emp.checkOut})\n`);
        else message += `- Tidak ada\n`;
        
        message += `\n⚪ *BELUM HADIR/ABSEN (${belumHadir.length}):*\n`;
        if(belumHadir.length > 0) belumHadir.forEach(emp => message += `- ${emp.name}\n`);
        else message += `- Semua Karyawan Hadir\n`;

        try {
            if (imageBlob) {
                const formData = new FormData();
                formData.append("chat_id", TELEGRAM_CHAT_ID);
                formData.append("photo", imageBlob, "selfie.jpg");
                formData.append("caption", message);
                formData.append("parse_mode", "Markdown");
                await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`, { method: 'POST', body: formData });
            } else {
                await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: message, parse_mode: 'Markdown' })
                });
            }
        } catch(err) { console.error("Gagal mengirim notifikasi Telegram:", err); }
    }
   
