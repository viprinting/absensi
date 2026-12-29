// ==========================================================
// VERIFIKASI ANTI SALAH TEKAN (4 OPSI PENJUMLAHAN <= 10)
// Memblokir tombol #btn-start-countdown & tombol Enter
// sampai jawaban benar dipilih, lalu klik Lanjut langsung
// menjalankan hitung mundur pengambilan foto bawaan aplikasi.
// ==========================================================
(function () {
    'use strict';

    const AUTO_CANCEL_SECONDS = 20;
    const WRONG_COOLDOWN_MS = 1000;
    const MAX_SUM = 10;

    // 45 kombinasi penjumlahan positif (a >= 1, b >= 1, a + b <= 10 -> hasil 2..10)
    const QUESTION_POOL = [];
    for (let a = 1; a <= MAX_SUM - 1; a++) {
        for (let b = 1; b <= MAX_SUM - 1; b++) {
            if (a + b <= MAX_SUM) {
                QUESTION_POOL.push({ a, b, ans: a + b });
            }
        }
    }

    let currentQuestion = null;
    let isSolved = false;
    let isLockedWrong = false;
    let isLaunching = false;
    let isOverlayActive = false;
    let pendingActionLabel = '';
    let remainingSeconds = AUTO_CANCEL_SECONDS;
    let idleInterval = null;
    let wrongTimer = null;

    function el(id) {
        return document.getElementById(id);
    }

    function shuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function generateQuestion() {
        let q = QUESTION_POOL[Math.floor(Math.random() * QUESTION_POOL.length)];
        if (currentQuestion && QUESTION_POOL.length > 1) {
            let guard = 0;
            while (q.a === currentQuestion.a && q.b === currentQuestion.b && guard < 10) {
                q = QUESTION_POOL[Math.floor(Math.random() * QUESTION_POOL.length)];
                guard++;
            }
        }

        // Ambil 3 pengecoh unik dalam rentang 2..10, prioritaskan yang dekat dengan jawaban
        const pool = [];
        for (let n = 2; n <= MAX_SUM; n++) {
            if (n !== q.ans) pool.push(n);
        }
        const near = shuffle(pool.filter(n => Math.abs(n - q.ans) <= 3));
        const far = shuffle(pool.filter(n => Math.abs(n - q.ans) > 3));
        const distractors = near.concat(far).slice(0, 3);
        const options = shuffle([q.ans].concat(distractors));

        return { a: q.a, b: q.b, ans: q.ans, options };
    }

    function isStepBackVisible() {
        const overlay = el('countdown-overlay');
        const stepBack = el('step-back-warning');
        if (!overlay || !stepBack) return false;
        const overlayShown = !overlay.classList.contains('hidden') && overlay.style.display !== 'none';
        const stepBackShown = !stepBack.classList.contains('hidden') && stepBack.style.display !== 'none';
        return overlayShown && stepBackShown;
    }

    function inferActionLabel() {
        if (pendingActionLabel) return pendingActionLabel;
        const statusText = (el('attendance-status-text')?.textContent || '').toLowerCase();
        const btnOut = el('btn-check-out');
        if (statusText.includes('sudah absen masuk') || (btnOut && !btnOut.classList.contains('hidden'))) {
            return 'ABSEN PULANG';
        }
        return 'ABSEN MASUK';
    }

    function clearTimers() {
        if (idleInterval) {
            clearInterval(idleInterval);
            idleInterval = null;
        }
        if (wrongTimer) {
            clearTimeout(wrongTimer);
            wrongTimer = null;
        }
    }

    function updateCountdownHint() {
        const timerEl = el('anti-tap-timer');
        if (!timerEl) return;
        timerEl.textContent = `Otomatis batal dalam ${remainingSeconds}d`;
    }

    function cancelOverlaySafely() {
        clearTimers();
        isSolved = false;
        isLockedWrong = false;
        isLaunching = false;
        const cancelBtn = el('btn-cancel-snap');
        if (cancelBtn && isStepBackVisible()) {
            cancelBtn.click();
        }
    }

    function startIdleTimer() {
        if (idleInterval) clearInterval(idleInterval);
        remainingSeconds = AUTO_CANCEL_SECONDS;
        updateCountdownHint();
        idleInterval = setInterval(() => {
            if (!isStepBackVisible() || isLaunching) {
                clearTimers();
                return;
            }
            remainingSeconds -= 1;
            if (remainingSeconds <= 0) {
                cancelOverlaySafely();
                return;
            }
            updateCountdownHint();
        }, 1000);
    }

    function setStartButtonState(unlocked) {
        const startBtn = el('btn-start-countdown');
        if (!startBtn) return;

        startBtn.disabled = !unlocked;
        if (unlocked) {
            startBtn.classList.remove('bg-slate-400', 'opacity-60', 'cursor-not-allowed');
            startBtn.classList.add('bg-emerald-500', 'hover:bg-emerald-600');
            startBtn.innerHTML = '<i class="fa-solid fa-play"></i> Lanjut Foto';
        } else {
            startBtn.classList.remove('bg-emerald-500', 'hover:bg-emerald-600');
            startBtn.classList.add('bg-slate-400', 'opacity-60', 'cursor-not-allowed');
            startBtn.innerHTML = '<i class="fa-solid fa-lock"></i> Terkunci';
        }
    }

    function setFeedback(text, tone) {
        const fb = el('anti-tap-feedback');
        if (!fb) return;
        fb.textContent = text || '';
        fb.className = 'mt-1.5 text-[11px] font-semibold text-center leading-snug ';
        if (tone === 'ok') {
            fb.className += 'text-emerald-300';
        } else if (tone === 'err') {
            fb.className += 'text-rose-300';
        } else {
            fb.className += 'text-white/80';
        }
    }

    function renderActionBadge() {
        const badge = el('anti-tap-action-badge');
        if (!badge) return;
        const label = inferActionLabel();
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        badge.textContent = `${label} • ${hh}:${mm}`;
        if (label === 'ABSEN PULANG') {
            badge.className = 'inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-rose-500/90 text-white mb-1.5';
        } else {
            badge.className = 'inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-emerald-500/90 text-white mb-1.5';
        }
    }

    function renderQuestion() {
        const qEl = el('anti-tap-question');
        const gridEl = el('anti-tap-options');
        if (!qEl || !gridEl) return;

        currentQuestion = generateQuestion();
        isSolved = false;
        isLockedWrong = false;
        setStartButtonState(false);
        renderActionBadge();
        qEl.textContent = `${currentQuestion.a} + ${currentQuestion.b} = ?`;
        setFeedback('Pilih jawaban benar dulu.', 'neutral');

        gridEl.innerHTML = '';
        currentQuestion.options.forEach(num => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = String(num);
            btn.dataset.val = String(num);
            btn.className = 'anti-tap-opt w-full py-2 rounded-xl bg-white/95 hover:bg-emerald-50 active:scale-95 text-slate-800 font-extrabold text-base sm:text-lg shadow border-2 border-transparent transition-all';
            btn.addEventListener('click', () => handleOptionClick(num, btn));
            gridEl.appendChild(btn);
        });
    }

    function handleOptionClick(value, clickedBtn) {
        if (!currentQuestion || isLockedWrong || isLaunching) return;

        const gridEl = el('anti-tap-options');
        const allBtns = gridEl ? Array.from(gridEl.querySelectorAll('button')) : [];

        if (value === currentQuestion.ans) {
            isSolved = true;
            allBtns.forEach(b => {
                b.className = 'anti-tap-opt w-full py-2 rounded-xl bg-white/60 text-slate-500 font-extrabold text-base sm:text-lg border-2 border-transparent transition-all';
            });
            clickedBtn.className = 'anti-tap-opt w-full py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-base sm:text-lg shadow-lg border-2 border-white scale-[1.02] transition-all';
            setStartButtonState(true);
            setFeedback('Benar! Tekan Lanjut Foto.', 'ok');
            startIdleTimer();
            if (navigator.vibrate) {
                try { navigator.vibrate(20); } catch (_) {}
            }
            return;
        }

        // Jawaban salah: kunci sebentar 1 detik lalu ganti soal baru
        isSolved = false;
        isLockedWrong = true;
        setStartButtonState(false);
        allBtns.forEach(b => {
            b.disabled = true;
            b.className = 'anti-tap-opt w-full py-2 rounded-xl bg-white/40 text-slate-500 font-extrabold text-base sm:text-lg border-2 border-transparent opacity-60 cursor-not-allowed transition-all';
        });
        clickedBtn.className = 'anti-tap-opt w-full py-2 rounded-xl bg-rose-500 text-white font-extrabold text-base sm:text-lg shadow border-2 border-white opacity-100 cursor-not-allowed transition-all';
        setFeedback('Salah, soal diganti...', 'err');
        if (navigator.vibrate) {
            try { navigator.vibrate([30, 40, 30]); } catch (_) {}
        }

        if (wrongTimer) clearTimeout(wrongTimer);
        wrongTimer = setTimeout(() => {
            wrongTimer = null;
            if (!isStepBackVisible() || isLaunching) return;
            renderQuestion();
            startIdleTimer();
        }, WRONG_COOLDOWN_MS);
    }

    function syncOverlayState() {
        const visible = isStepBackVisible();
        if (visible && !isOverlayActive) {
            isOverlayActive = true;
            isLaunching = false;
            renderQuestion();
            startIdleTimer();
        } else if (!visible && isOverlayActive) {
            isOverlayActive = false;
            isLaunching = false;
            isSolved = false;
            isLockedWrong = false;
            pendingActionLabel = '';
            clearTimers();
            setStartButtonState(false);
        }
    }

    function initAntiTap() {
        const overlay = el('countdown-overlay');
        const stepBack = el('step-back-warning');
        const startBtn = el('btn-start-countdown');
        const cancelBtn = el('btn-cancel-snap');
        if (!overlay || !stepBack || !startBtn || !el('anti-tap-box')) return;

        const btnIn = el('btn-auto-check-in');
        const btnOut = el('btn-check-out');
        if (btnIn) {
            btnIn.addEventListener('click', () => { pendingActionLabel = 'ABSEN MASUK'; }, true);
        }
        if (btnOut) {
            btnOut.addEventListener('click', () => { pendingActionLabel = 'ABSEN PULANG'; }, true);
        }

        setStartButtonState(false);

        // Blokir klik Lanjut bila jawaban belum benar (capture phase)
        startBtn.addEventListener('click', (e) => {
            if (!isSolved || isLockedWrong || isLaunching) {
                e.preventDefault();
                e.stopImmediatePropagation();
                setFeedback('Pilih jawaban benar terlebih dahulu.', 'err');
                return;
            }
            // Jawaban benar -> biarkan klik meneruskan ke listener hitung mundur bawaan
            isLaunching = true;
            clearTimers();
            setTimeout(() => {
                setStartButtonState(false);
            }, 0);
        }, true);

        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                clearTimers();
                isSolved = false;
                isLockedWrong = false;
                isLaunching = false;
                pendingActionLabel = '';
            }, true);
        }

        // Cegah bypass via tombol Enter sebelum soal terjawab
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && isStepBackVisible() && (!isSolved || isLockedWrong || isLaunching)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                setFeedback('Pilih jawaban benar terlebih dahulu.', 'err');
            }
        }, true);

        // Batal otomatis jika layar dimatikan atau berpindah tab
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && isStepBackVisible() && !isLaunching) {
                cancelOverlaySafely();
            }
        });

        const observer = new MutationObserver(syncOverlayState);
        observer.observe(overlay, { attributes: true, attributeFilter: ['class', 'style'] });
        observer.observe(stepBack, { attributes: true, attributeFilter: ['class', 'style'] });

        syncOverlayState();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAntiTap);
    } else {
        initAntiTap();
    }
})();