    function turnOffCamera() {
        const videoEl = UI.el('camera-stream');
        if (videoEl && videoEl.srcObject) {
            videoEl.srcObject.getTracks().forEach(track => track.stop());
            videoEl.srcObject = null;
        }
        const inputEl = UI.el('employee-code-input');
        if (inputEl) inputEl.disabled = true;
        
        UI.hide('camera-loading'); UI.hide('camera-denied');
    }

    async function initCamera() {
        const contentAbsensi = UI.el('tab-content-absensi');
        if (contentAbsensi && contentAbsensi.classList.contains('hidden')) return; 
        
        const loadingOverlay = UI.el('camera-loading');
        const inputEl = UI.el('employee-code-input');
        
        UI.show('camera-loading');
        loadingOverlay.classList.remove('opacity-0');
        UI.hide('camera-denied');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
            const videoEl = UI.el('camera-stream');
            videoEl.srcObject = stream;

            const track = stream.getVideoTracks()[0];
            track.onended = () => {
                inputEl.disabled = true;
                UI.show('camera-denied');
                showToast("Kamera Terputus", "Izin kamera baru saja dicabut. Silakan izinkan kembali.", "error");
            };

            loadingOverlay.classList.add('opacity-0');
            setTimeout(() => {
                UI.hide('camera-loading');
                inputEl.disabled = false;
                inputEl.focus(); 
            }, 300);

        } catch (err) {
            console.error("Gagal mengakses kamera:", err);
            UI.hide('camera-loading');
            UI.show('camera-denied');
            showToast("Akses Ditolak", "Aplikasi dikunci karena tidak ada izin kamera.", "error");
        }
    }

    function cobaLagiKamera() { initCamera(); }

    async function startCountdownAndSnap() {
        const videoElCheck = UI.el('camera-stream');
        if (!videoElCheck.srcObject || videoElCheck.srcObject.getVideoTracks().length === 0) return Promise.resolve(null); 

        return new Promise((resolve) => {
            const cameraContainer = UI.el('camera-container');
            const videoEl = UI.el('camera-stream');
            const backdrop = UI.el('camera-backdrop');
            const overlay = UI.el('countdown-overlay');
            const numberEl = UI.el('countdown-number');
            const statusIcon = UI.el('camera-status');
            const warningDiv = UI.el('step-back-warning');
            const btnStart = UI.el('btn-start-countdown');
            const btnCancel = UI.el('btn-cancel-snap'); 
            
            if (document.activeElement) document.activeElement.blur();

            UI.show('camera-backdrop');
            requestAnimationFrame(() => backdrop.classList.remove('opacity-0'));

            if (isMobileDevice) {
                cameraContainer.className = "fixed top-0 left-0 w-full h-[100dvh] z-[70] transition-all duration-300 ease-in-out bg-black";
                videoEl.className = "w-full h-full object-cover rounded-none mirror-video transition-all duration-300";
            } else {
                cameraContainer.className = "fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[90vw] h-[75vh] max-w-sm z-[70] transition-all duration-500 ease-in-out";
                videoEl.className = "w-full h-full object-cover rounded-3xl shadow-2xl bg-slate-200 mirror-video transition-all duration-500";
            }
            UI.hide('camera-status');

            overlay.classList.remove('hidden', 'rounded-full', 'opacity-0');
            if (isMobileDevice) overlay.classList.add('flex', 'rounded-none');
            else overlay.classList.add('flex', 'rounded-3xl'); 
            
            UI.toggleFlex('step-back-warning', true);
            UI.hide('countdown-number');

            const cancelTimer = () => {
                btnStart.removeEventListener('click', startTimer);
                btnCancel.removeEventListener('click', cancelTimer);
                document.removeEventListener('keydown', enterHandler);

                overlay.classList.remove('bg-black/60', 'flex', 'rounded-3xl', 'rounded-none');
                overlay.classList.add('hidden', 'opacity-0');
                
                cameraContainer.className = "relative w-24 h-24 mx-auto mb-6 transition-all duration-500 ease-in-out z-10";
                videoEl.className = "w-full h-full object-cover rounded-full shadow-inner border-4 border-emerald-100 bg-slate-200 mirror-video transition-all duration-500";
                UI.show('camera-status');

                backdrop.classList.add('opacity-0');
                setTimeout(() => UI.hide('camera-backdrop'), 300);

                resolve(null); 
            };

            const startTimer = async () => {
                btnStart.removeEventListener('click', startTimer);
                btnCancel.removeEventListener('click', cancelTimer); 
                document.removeEventListener('keydown', enterHandler);

                UI.toggleFlex('step-back-warning', false);
                UI.show('countdown-number');

                let count = 3;
                numberEl.textContent = count;
               
                const interval = setInterval(async () => {
                    count--;
                    if (count > 0) {
                        numberEl.textContent = count;
                    } else {
                        clearInterval(interval);
                        
                        numberEl.innerHTML = `
                            <div class="flex flex-col items-center">
                                <span class="text-7xl mb-2">📸</span>
                                <span class="text-sm font-medium text-white/90 bg-black/50 px-4 py-1.5 rounded-full">Tahan posisi...</span>
                            </div>
                        `;
                        
                        const blob = await takeSnapshot();
                        
                        numberEl.innerHTML = `
                            <div class="flex flex-col items-center">
                                <span class="text-6xl text-emerald-400 mb-2"><i class="fa-solid fa-circle-check"></i></span>
                                <span class="text-sm font-medium text-white/90 bg-black/50 px-4 py-1.5 rounded-full">Selesai!</span>
                            </div>
                        `;
                        
                        await new Promise(resolveDelay => setTimeout(resolveDelay, 1500));
                        
                        numberEl.innerHTML = ""; 
                        
                        overlay.classList.remove('bg-black/60', 'flex', 'rounded-3xl', 'rounded-none');
                        overlay.classList.add('hidden', 'opacity-0');
                        
                        cameraContainer.className = "relative w-24 h-24 mx-auto mb-6 transition-all duration-500 ease-in-out z-10";
                        videoEl.className = "w-full h-full object-cover rounded-full shadow-inner border-4 border-emerald-100 bg-slate-200 mirror-video transition-all duration-500";
                        UI.show('camera-status');

                        backdrop.classList.add('opacity-0');
                        setTimeout(() => UI.hide('camera-backdrop'), 300);

                        resolve(blob);
                    }
                }, 1000);
            };

            const enterHandler = (e) => {
                if (e.key === 'Enter') { e.preventDefault(); startTimer(); }
            };

            btnStart.addEventListener('click', startTimer);
            btnCancel.addEventListener('click', cancelTimer); 
            document.addEventListener('keydown', enterHandler);
        });
    }

    async function takeSnapshot() {
        const video = UI.el('camera-stream');
        const canvas = UI.el('canvas-capture');
        if (!video.srcObject || video.videoWidth === 0) return null;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/jpeg', 0.8));
    }

    function initLocation() {
        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(
                (position) => { userLocation.lat = position.coords.latitude; userLocation.lng = position.coords.longitude; },
                (error) => { showToast("Akses Lokasi Ditolak", "Mohon izinkan akses lokasi agar absen lebih akurat.", "warning"); },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
        }
    }
