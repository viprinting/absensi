  let tempFpWaNumber = null;
let tempAppWaNumber = null;

    // --- HELPER FUNCTIONS ---
    const UI = {
        el: (id) => document.getElementById(id),
        show: (id) => UI.el(id)?.classList.remove('hidden'),
        hide: (id) => UI.el(id)?.classList.add('hidden'),
        toggleFlex: (id, isShow) => {
            const el = UI.el(id);
            if(!el) return;
            isShow ? (el.classList.remove('hidden'), el.classList.add('flex')) : (el.classList.remove('flex'), el.classList.add('hidden'));
        }
    };

    async function withLoading(btnId, loadingText, asyncAction) {
        const btn = UI.el(btnId);
        if (!btn) return await asyncAction(); 
        const originalHTML = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<div class="loader inline-block mr-2 border-2"></div> ${loadingText}`;
        try {
            await asyncAction();
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHTML;
        }
    }

    function startOtpTimer(timerId, btnId, timestamp, onExpire) {
        const timerEl = UI.el(timerId);
        const btnReset = UI.el(btnId);
        
        if(btnReset) {
            btnReset.disabled = false;
            btnReset.classList.replace('bg-slate-300', 'bg-blue-600') || btnReset.classList.replace('bg-slate-300', 'bg-emerald-600');
            btnReset.classList.remove('cursor-not-allowed', 'text-slate-500');
        }
        
        return setInterval(() => {
            const timeLeft = (5 * 60 * 1000) - (Date.now() - timestamp);
            if (timeLeft <= 0) {
                if(timerEl) {
                    timerEl.textContent = "KEDALUWARSA";
                    timerEl.classList.add('text-rose-600', 'font-black');
                }
                if(btnReset) {
                    btnReset.disabled = true;
                    btnReset.classList.add('bg-slate-300', 'text-slate-500', 'cursor-not-allowed');
                    btnReset.classList.remove('bg-blue-600', 'bg-emerald-600'); 
                }
                if (onExpire) onExpire();
                return;
            }
            if(timerEl) {
                const m = Math.floor(timeLeft / 60000).toString().padStart(2, '0');
                const s = Math.floor((timeLeft % 60000) / 1000).toString().padStart(2, '0');
                timerEl.textContent = `${m}:${s}`;
            }
        }, 1000);
    }
    // --- END OF HELPERS ---

   // Ganti bagian ini di index (4).html menjadi:
const SUPABASE_URL = 'https://tigszfvmbpvznotykryx.supabase.co'; //
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRpZ3N6ZnZtYnB2em5vdHlrcnl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3MzQwMjcsImV4cCI6MjA5OTMxMDAyN30.O0-y9FI_sikkPVig2XNDJ_zlTnfJZv-hRirPurs8yQc'; //
    const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    // Ganti bagian ini di index (4).html menjadi:
const TELEGRAM_BOT_TOKEN = "8863289019:AAGy7A9x9AV3HD7Kh2Xbzv-O3JZSlNERtZo"; //
const TELEGRAM_CHAT_ID = "-1004473111299"; //

    const AppState = {
        user: null, attendance: [], holidays: new Set(),
        admin: { employees: {}, attendance: [] }
    };
    const ALLOWED_ADMIN_ROLES = ['Bendahara', 'Owner', 'HRD'];
    
    let masterEmployeeList = [];
    let cachedRecords = [];
    let userLocation = { lat: null, lng: null };
    let tempOtpCode = "", tempOtpUser = null, tempOtpTimestamp = 0; 
    let otpCountdownInterval = null; 
    let currentUser = JSON.parse(localStorage.getItem('attendance_user')) || null;
    let isAutoCheckInRunning = false;
    let appOtpCode = "", appOtpTimestamp = 0;
    let appOtpInterval = null;
    let pendingWaNumber = "";

    const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobi/i.test(navigator.userAgent) || window.innerWidth < 768;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

    // Toggle Password Visibility Logic
    const loginPasswordInput = UI.el('login-password');
    const togglePasswordBtn = UI.el('toggle-password');
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', () => {
            const type = loginPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            loginPasswordInput.setAttribute('type', type);
            if (type === 'text') {
                UI.hide('icon-eye'); UI.show('icon-eye-off');
            } else {
                UI.show('icon-eye'); UI.hide('icon-eye-off');
            }
        });
    }

    // Modal Events
    const btnForgotPassword = UI.el('btn-forgot-password');
    const btnBackToLogin = UI.el('btn-back-to-login');
    if (btnForgotPassword && btnBackToLogin) {
        btnForgotPassword.onclick = () => { UI.hide('login-form-container'); UI.toggleFlex('forgot-password-help', true); };
        btnBackToLogin.onclick = () => { UI.toggleFlex('forgot-password-help', false); UI.show('login-form-container'); };
    }

    // Tab Navigation Logic Refactored
    function switchAppTab(tabId) {
        ['absensi', 'calendar', 'slips', 'tasks'].forEach(t => {
            const btn = UI.el(`btn-tab-${t}`);
            const isActive = (t === tabId);
            if (btn) {
                btn.className = `flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors border-b-2 focus:outline-none ${isActive ? 'text-emerald-600 border-emerald-600' : 'text-slate-500 border-transparent hover:text-slate-700'}`;
            }
            isActive ? UI.show(`tab-content-${t}`) : UI.hide(`tab-content-${t}`);
        });

        if (tabId === 'absensi') initCamera(); else turnOffCamera();
    if (tabId === 'tasks') loadDailyTasks();
    }
