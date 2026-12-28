// ==========================================
// FUNGSI BANTUAN WAKTU & TANGGAL
// ==========================================
function isSameWeek(dateStr) {
    const taskDate = parseDateLocalSafe(dateStr);
    const today = new Date();
    taskDate.setHours(0,0,0,0); today.setHours(0,0,0,0);
    const day = today.getDay(); 
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return taskDate >= monday && taskDate <= sunday;
}

function isSameMonth(dateStr) {
    const taskDate = parseDateLocalSafe(dateStr);
    const today = new Date();
    return taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear();
}

function parseDateLocalSafe(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function formatDateObj(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Digunakan untuk pre-generate tanggal tugas ke depan
function getDatesForTask(task, baseDate) {
    let targetDates = [];
    
    if (task.schedule_type === 'harian') {
        targetDates.push(formatDateObj(baseDate));
    } else if (task.task_type === 'sekali') {
        // Untuk tugas 'sekali', gunakan schedule_date sebagai timestamp atau tanggal tertentu
        // Asumsi: schedule_date di tabel diisi dengan unix timestamp atau format YYYYMMDD.
        // Jika formatnya hanya angka tanggal (1-31), kita gunakan bulan/tahun saat ini.
        if (task.schedule_date) {
             const lastDay = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0).getDate();
             const safeDay = Math.max(1, Math.min(Number(task.schedule_date), lastDay));
             const target = new Date(baseDate.getFullYear(), baseDate.getMonth(), safeDay);
             targetDates.push(formatDateObj(target));
        } else {
             // Fallback jika schedule_date null, set hari ini
             targetDates.push(formatDateObj(baseDate));
        }
    } else if (task.schedule_type === 'mingguan') {
        let days = task.schedule_days;
        if (typeof days === 'string') days = days.replace(/[{}]/g, '').split(',').map(Number);
        if (!days) return targetDates;

        const day = baseDate.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const monday = new Date(baseDate);
        monday.setDate(baseDate.getDate() + diffToMonday);

        days.forEach(d => {
            const target = new Date(monday);
            const addDays = d === 0 ? 6 : d - 1; // 0 di JS adalah Minggu, diasumsikan index database (0=Minggu, 1=Senin)
            target.setDate(monday.getDate() + addDays);
            targetDates.push(formatDateObj(target));
        });
    } else if (task.schedule_type === 'bulanan') {
        if (!task.schedule_date) return targetDates;
        const lastDay = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0).getDate();
        const safeDay = Math.max(1, Math.min(Number(task.schedule_date), lastDay));
        const target = new Date(baseDate.getFullYear(), baseDate.getMonth(), safeDay);
        targetDates.push(formatDateObj(target));
    }
    return targetDates;
}

// ==========================================
// HELPER LENCANA PENILAIAN TUGAS
// ==========================================
function renderEvaluationBadge(evaluation) {
    if (!evaluation || String(evaluation).trim() === '') return '';

    const normalized = String(evaluation).trim().toLowerCase().replace(/_/g, ' ');

    const badgeConfigs = {
        'sangat baik': {
            label: 'Sangat Baik',
            icon: 'fa-solid fa-award',
            classes: 'bg-emerald-100 text-emerald-700 border-emerald-300'
        },
        'baik': {
            label: 'Baik',
            icon: 'fa-solid fa-thumbs-up',
            classes: 'bg-blue-100 text-blue-700 border-blue-300'
        },
        'perlu diperbaiki': {
            label: 'Perlu Diperbaiki',
            icon: 'fa-solid fa-triangle-exclamation',
            classes: 'bg-amber-100 text-amber-800 border-amber-300'
        }
    };

    const config = badgeConfigs[normalized];
    if (!config) {
        return `<span class="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 rounded-full">
                    <i class="fa-solid fa-tag"></i> ${evaluation}
                </span>`;
    }

    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold ${config.classes} border px-2 py-0.5 rounded-full shadow-2xs">
                <i class="${config.icon}"></i> ${config.label}
            </span>`;
}

// ==========================================
// FUNGSI TUGAS HARIAN (TAMPILAN UI)
// ==========================================
async function loadDailyTasks(skipGenerate = false) {
    if (!currentUser) return;
    UI.show('task-loading'); UI.hide('task-empty'); UI.el('tasks-container').innerHTML = '';

    // SAFETY NET: Sinkronkan tugas baru secara senyap (skipWa=true agar UI tidak pernah spam WA)
    if (!skipGenerate) {
        await generateAndSendDailyTasks(currentUser, true);
    }

    const todayStr = getLocalDateString();
    const todayDate = new Date();
    // Tarik data tugas mulai dari awal bulan ini untuk mencakup bulanan dan mingguan
    const startOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    
    // 1. Tarik log tugas (kolom evaluation otomatis ikut tertarik melalui select('*'))
    const { data: rawTasks, error: logErr } = await supabaseClient.from('daily_task_logs')
        .select('*')
        .eq('pic_id', currentUser.id)
        .or(`task_date.gte.${formatDateObj(startOfMonth)},is_completed.eq.false`)
        .order('task_date', { ascending: true })
        .order('id');
        
    // 2. Tarik master tugas untuk mengecek tipe jadwal (harian/mingguan/bulanan)
    const { data: masterTasks, error: masterErr } = await supabaseClient.from('employee_tasks')
        .select('id, schedule_type, task_type')
        .eq('pic_id', currentUser.id);

    UI.hide('task-loading');
    if (logErr) { showToast("Error Supabase", logErr.message, "error"); return; }
    if (!rawTasks || rawTasks.length === 0) {
        UI.show('task-empty'); UI.el('task-progress-badge').innerText = "0/0 Selesai"; return;
    }

    // 3. Kelompokkan Data
    let grouped = { harian: [], sekali: [], mingguan: [], bulanan: [] };
    let totalTasks = 0; let completedTasks = 0;

    rawTasks.forEach(task => {
        const master = masterTasks ? masterTasks.find(m => m.id === task.task_id) : null;
        const schedType = master ? master.schedule_type : 'harian';
        const taskType = master ? master.task_type : 'rutin';

        let group = 'harian';
        let isValidForView = false;

        if (taskType === 'sekali') {
            group = 'sekali';
            isValidForView = task.task_date === todayStr || (!task.is_completed && task.task_date < todayStr) || task.task_date > todayStr;
        } else if (schedType === 'mingguan') {
            group = 'mingguan';
            isValidForView = isSameWeek(task.task_date) || (!task.is_completed && task.task_date < todayStr);
        } else if (schedType === 'bulanan') {
            group = 'bulanan';
            isValidForView = isSameMonth(task.task_date) || (!task.is_completed && task.task_date < todayStr);
        } else {
    group = 'harian';
    isValidForView = task.task_date === todayStr || (!task.is_completed && task.task_date < todayStr && isSameMonth(task.task_date));
}

        if (isValidForView) {
            grouped[group].push(task);
            totalTasks++;
            if (task.is_completed) completedTasks++;
        }
    });

    if (totalTasks === 0) { UI.show('task-empty'); UI.el('task-progress-badge').innerText = "0/0 Selesai"; return; }

    UI.el('task-progress-badge').innerText = `${completedTasks}/${totalTasks} Selesai`;
    
    // 4. Render ke HTML
    let taskHTML = '';
    const groupTitles = { 
        harian: '<i class="fa-solid fa-sun text-amber-500 mr-2"></i>Tugas Harian', 
        sekali: '<i class="fa-solid fa-bolt text-blue-500 mr-2"></i>Tugas Sekali', 
        mingguan: '<i class="fa-solid fa-calendar-week text-indigo-500 mr-2"></i>Tugas Mingguan', 
        bulanan: '<i class="fa-solid fa-calendar-days text-emerald-500 mr-2"></i>Tugas Bulanan' 
    };

    for (const key of ['harian', 'sekali', 'mingguan', 'bulanan']) {
        if (grouped[key].length > 0) {
            taskHTML += `<h4 class="text-xs font-bold text-slate-700 uppercase tracking-wider mt-5 mb-3 border-b border-slate-100 pb-1">${groupTitles[key]}</h4>`;
            
       // Di dalam fungsi loadDailyTasks() pada bagian render group ['harian', 'sekali', 'mingguan', 'bulanan']
grouped[key].forEach(task => {
    const isExpiredHarian = (key === 'harian' && !task.is_completed && task.task_date < todayStr);
    const isChecked = task.is_completed ? 'checked' : '';
    const isDisabled = isExpiredHarian ? 'disabled' : '';

    let textStyle = 'text-slate-700 font-medium';
    let bgStyle = 'bg-white border-emerald-200 shadow-sm';

    if (task.is_completed) {
        const hasEval = task.evaluation && String(task.evaluation).trim() !== '';
        textStyle = 'line-through text-slate-400';
        bgStyle = hasEval ? 'bg-slate-50 border-slate-200' : 'bg-slate-50 border-slate-200 opacity-75';
    } else if (isExpiredHarian) {
        textStyle = 'line-through text-rose-700/70';
        bgStyle = 'bg-rose-50/60 border-rose-200 opacity-80';
    }

    let dateLabel = "";
    if (task.is_completed && task.completed_at) {
        const cDate = new Date(task.completed_at);
        dateLabel = `<span class="inline-flex items-center text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded"><i class="fa-solid fa-check mr-1"></i>Selesai: ${cDate.getDate()} ${cDate.toLocaleString('id-ID', {month:'short'})}</span>`;
    } else {
        const tDate = parseDateLocalSafe(task.task_date);
        const tglString = `${tDate.getDate()} ${tDate.toLocaleString('id-ID', {month:'short'})}`;
        if (isExpiredHarian) {
            dateLabel = `<span class="inline-flex items-center text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-bold"><i class="fa-solid fa-circle-xmark mr-1"></i>Tidak Dilaksanakan: ${tglString}</span>`;
        } else if (task.task_date < todayStr) {
            dateLabel = `<span class="inline-flex items-center text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold"><i class="fa-solid fa-circle-exclamation mr-1"></i>Tunggakan: ${tglString}</span>`;
        } else if (key !== 'harian') {
            dateLabel = `<span class="inline-flex items-center text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded"><i class="fa-solid fa-bullseye mr-1"></i>Target: ${tglString}</span>`;
        }
    }

    const evalBadge = renderEvaluationBadge(task.evaluation);
    const badgesRow = (dateLabel || evalBadge)
        ? `<div class="flex flex-wrap items-center gap-1.5 mt-1.5">${dateLabel}${evalBadge}</div>`
        : '';

    const cursorClass = isExpiredHarian ? 'cursor-not-allowed' : 'cursor-pointer';

    taskHTML += `
        <div class="flex items-start gap-3 p-3 rounded-xl border ${bgStyle} transition-all mb-2">
            <input type="checkbox" id="task-${task.id}" ${isChecked} ${isDisabled}
                onchange="toggleTaskCompletion(${task.id}, this.checked, '${task.task_date}', '${key}')"
                class="mt-1 w-5 h-5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 ${cursorClass} disabled:opacity-50 disabled:bg-slate-200">
            <label for="task-${task.id}" class="text-sm ${cursorClass} select-none flex-1 leading-tight">
                <span class="${textStyle}">${task.task_name}</span>
                ${badgesRow}
            </label>
        </div>
    `;
});
        }
    }
    UI.el('tasks-container').innerHTML = taskHTML;
}

window.toggleTaskCompletion = async function(taskId, isCompleted, taskDate = null, schedType = 'harian') {
    const todayStr = getLocalDateString();
    if (schedType === 'harian' && taskDate && taskDate < todayStr) {
        showToast("Tugas Terkunci", "Tugas harian yang sudah lewat hari tidak dapat dicentang.", "error");
        loadDailyTasks(true);
        return;
    }

    try {
        // Gunakan zona waktu Makassar (WITA) karena Supabase sudah diset ke timestamp without time zone
        const waktuLokal = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Makassar' });

        // 1. Update status tugas di log, dan secara bersamaan ambil 'task_id' (ID tabel master)
        const { data: logData, error: logErr } = await supabaseClient
            .from('daily_task_logs')
            .update({ 
                is_completed: isCompleted, 
                completed_at: isCompleted ? waktuLokal : null 
            })
            .eq('id', taskId)
            .select('task_id') // Tambahan: Tarik ID master tugas untuk dievaluasi
            .single();
            
        if (logErr) throw logErr;

        // 2. KUNCI PERUBAHAN: Jika tugas di-uncheck (belum selesai)
        if (isCompleted === false && logData && logData.task_id) {
            const masterTaskId = logData.task_id;

            // Cek rincian tugas master di tabel employee_tasks
            const { data: masterTask, error: masterErr } = await supabaseClient
                .from('employee_tasks')
                .select('task_type, is_active')
                .eq('id', masterTaskId)
                .single();

            if (masterErr) throw masterErr;

            // Jika tugas bertipe 'sekali' dan saat ini statusnya nonaktif, maka aktifkan kembali!
            if (masterTask && masterTask.task_type === 'sekali' && masterTask.is_active === false) {
                const { error: updateMasterErr } = await supabaseClient
                    .from('employee_tasks')
                    .update({ is_active: true })
                    .eq('id', masterTaskId);
                    
                if (updateMasterErr) throw updateMasterErr;
                console.log(`Tugas 'sekali' (ID Master: ${masterTaskId}) diaktifkan kembali.`);
            }
        }
        
        // 3. Refresh list agar badge/teks terupdate
        loadDailyTasks(true); 

    } catch (error) {
        console.error("Gagal memperbarui status tugas:", error);
        // Jika Anda memiliki fungsi toast/alert, Anda bisa tambahkan di sini
        // showToast("Error", "Gagal memperbarui status tugas.", "error");
    }
};

let _taskGenChain = Promise.resolve();

function generateAndSendDailyTasks(user, skipWa = false) {
    if (!user) return Promise.resolve();
    const run = () => _runGenerateAndSendDailyTasks(user, skipWa);
    _taskGenChain = _taskGenChain.then(run, run);
    return _taskGenChain;
}

async function _runGenerateAndSendDailyTasks(user, skipWa = false) {
    try {
        const todayDate = new Date();
        const todayStr = getLocalDateString();

        // Cek apakah karyawan sudah absen masuk hari ini
        const { data: attRecord, error: attErr } = await supabaseClient
            .from('attendance')
            .select('id')
            .eq('employeeCode', user.code)
            .eq('date', todayStr)
            .limit(1)
            .maybeSingle();

        if (attErr) throw attErr;
        if (!attRecord) return;

        // 1. Tarik master tugas aktif
        const { data: masterTasks, error: masterErr } = await supabaseClient.from('employee_tasks')
            .select('*').eq('pic_id', user.id).eq('is_active', true);

        if (masterErr) throw masterErr;

        let logsToInsert = [];
        let onceTaskIdsCandidate = new Set();
        let insertedCount = 0;

        if (masterTasks && masterTasks.length > 0) {
            // 2. Hitung semua tanggal target terlebih dahulu (aman untuk lintas bulan/tahun)
            const allTargetDatesSet = new Set();
            const taskTargets = masterTasks.map(task => {
                const targetDates = [...new Set(getDatesForTask(task, todayDate).filter(Boolean))];
                targetDates.forEach(d => allTargetDatesSet.add(d));
                return { task, targetDates };
            });
            const allTargetDates = [...allTargetDatesSet];

            if (allTargetDates.length > 0) {
                const { data: existingLogs, error: existingErr } = await supabaseClient.from('daily_task_logs')
                    .select('task_id, task_date')
                    .eq('pic_id', user.id)
                    .in('task_date', allTargetDates);

                if (existingErr) throw existingErr;

                const existingSet = new Set((existingLogs || []).map(l => `${l.task_id}_${l.task_date}`));
                const seenInsertKeys = new Set();

                taskTargets.forEach(({ task, targetDates }) => {
                    targetDates.forEach(dateStr => {
                        const key = `${task.id}_${dateStr}`;
                        if (!existingSet.has(key) && !seenInsertKeys.has(key)) {
                            seenInsertKeys.add(key);
                            logsToInsert.push({
                                pic_id: user.id,
                                task_id: task.id,
                                task_name: task.task_name,
                                task_date: dateStr,
                                is_completed: false
                            });
                            if (task.task_type === 'sekali') onceTaskIdsCandidate.add(task.id);
                        }
                    });
                });
            }

            // Insert atomik: hanya baris baru yang benar-benar disisipkan yang dikembalikan DB
            if (logsToInsert.length > 0) {
                const { data: insertedRows, error: insertErr } = await supabaseClient
                    .from('daily_task_logs')
                    .upsert(logsToInsert, {
                        onConflict: 'pic_id,task_id,task_date',
                        ignoreDuplicates: true
                    })
                    .select('id, task_id, task_date');

                if (insertErr) throw insertErr;

                if (Array.isArray(insertedRows) && insertedRows.length > 0) {
                    insertedCount = insertedRows.length;
                    const insertedTaskIds = new Set(insertedRows.map(r => r.task_id));
                    const onceToDeactivate = [...onceTaskIdsCandidate].filter(id => insertedTaskIds.has(id));
                    if (onceToDeactivate.length > 0) {
                        const { error: deactErr } = await supabaseClient
                            .from('employee_tasks')
                            .update({ is_active: false })
                            .in('id', onceToDeactivate);
                        if (deactErr) console.error('Gagal menonaktifkan tugas sekali:', deactErr);
                    }
                }
            }
        }

        // Hentikan di sini jika dipanggil senyap (tab UI / update realtime)
        if (skipWa) return;

        // Hanya kirim WA jika database mengonfirmasi ada baris log BARU yang tersimpan oleh panggilan ini
        if (insertedCount === 0) {
            return;
        }

        // 3. AMBIL DATA UNTUK WA (Format Pengelompokan Standar)
        const { data: rawPending } = await supabaseClient.from('daily_task_logs')
            .select('*')
            .eq('pic_id', user.id)
            .eq('is_completed', false)
            .order('task_date', { ascending: true });

        // Ambil info master lagi secara independen (karena masterTasks di atas mungkin difilter is_active=true saja, 
        // padahal task yang is_active=false mungkin masih pending di daily_task_logs)
        const { data: allMasterTasks } = await supabaseClient.from('employee_tasks')
            .select('id, schedule_type, task_type')
            .eq('pic_id', user.id);

        let grouped = { harian: [], sekali: [], mingguan: [], bulanan: [] };
        
        (rawPending || []).forEach(task => {
            const master = (allMasterTasks || []).find(m => m.id === task.task_id);
            const schedType = master ? master.schedule_type : 'harian';
            const taskType = master ? master.task_type : 'rutin';

            if (taskType === 'sekali') grouped.sekali.push(task);
            else if (schedType === 'mingguan' && isSameWeek(task.task_date)) grouped.mingguan.push(task);
            else if (schedType === 'bulanan' && isSameMonth(task.task_date)) grouped.bulanan.push(task);
            else if (schedType === 'harian' && task.task_date === todayStr) grouped.harian.push(task);
            
            // Evaluasi Tunggakan
            if (taskType !== 'sekali' && task.task_date < todayStr && schedType === 'mingguan' && !isSameWeek(task.task_date)) grouped.mingguan.push(task);
            if (taskType !== 'sekali' && task.task_date < todayStr && schedType === 'bulanan' && !isSameMonth(task.task_date)) grouped.bulanan.push(task);
        });

        let hasTasks = grouped.harian.length + grouped.mingguan.length + grouped.bulanan.length + grouped.sekali.length > 0;

        if (user.wa_number && hasTasks) {
            let waText = `*DAFTAR TUGAS ANDA*\nHalo ${user.name},\nSelamat bekerja! Berikut adalah daftar tugas yang *belum selesai* untuk periode ini:\n\n`;
            const groupTitles = { harian: 'Harian', sekali: 'Sekali', mingguan: 'Mingguan', bulanan: 'Bulanan' };

            for (const key of ['harian', 'sekali', 'mingguan', 'bulanan']) {
                if (grouped[key].length > 0) {
                    waText += `*📁 Tugas ${groupTitles[key]}*\n`;
                    grouped[key].forEach((t, index) => { 
                        let dateInfo = "";
                        if (t.task_date < todayStr) dateInfo = " [Tunggakan]";
                        else if (key !== 'harian') dateInfo = ` [Target: ${formatWaDate(t.task_date)}]`;
                        waText += `${index + 1}. ${t.task_name}${dateInfo}\n`; 
                    });
                    waText += `\n`;
                }
            }
            waText += `_Buka aplikasi untuk melihat status lengkap dan menandai jika sudah dikerjakan._`;

            fetch('https://api.fonnte.com/send', {
                method: 'POST',
                headers: { 'Authorization': 'AiHV4a6BXReg6pGaariC', 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ target: user.wa_number, message: waText })
            }).catch(e => console.error("Gagal kirim WA", e));
        }
    } catch (err) {
        console.error("Sistem Tugas Gagal Memproses:", err);
    }
}

function formatWaDate(dateStr) {
    const [y, m, d] = dateStr.split('-');
    return `${parseInt(d)}/${parseInt(m)}`;
}

let realtimeTaskSubscription = null;
let activeRealtimeUser = null;
let realtimeLogReloadTimer = null; 

function initRealtimeTasks(user) {
    if (!user) return;
    activeRealtimeUser = user;

    if (realtimeTaskSubscription) supabaseClient.removeChannel(realtimeTaskSubscription);
    
    realtimeTaskSubscription = supabaseClient
        .channel(`tasks-realtime-${user.id}`)
        .on('postgres_changes', { 
            event: '*', 
            schema: 'public', 
            table: 'employee_tasks',
            filter: `pic_id=eq.${user.id}`
        }, async (payload) => {
            const taskContent = UI.el('tab-content-tasks');
            const isTaskTabActive = taskContent && !taskContent.classList.contains('hidden');
            
            if (payload.eventType === 'INSERT') {
                await generateAndSendDailyTasks(user, false); 
                if (isTaskTabActive) loadDailyTasks(true);
                else showToast("Tugas Baru", "Sistem admin menambahkan tugas baru.", "info");
                
            } else if (payload.eventType === 'UPDATE') {
                await generateAndSendDailyTasks(user, true); 
                if (isTaskTabActive) loadDailyTasks(true);
                else showToast("Tugas Diperbarui", "Ada perubahan rincian pada tugas Anda.", "info");
                
            } else if (payload.eventType === 'DELETE') {
                // Hapus log yang belum selesai berdasarkan ID master tugas yang dihapus
                if (payload.old && payload.old.id) {
                    await supabaseClient
                        .from('daily_task_logs')
                        .delete()
                        .eq('task_id', payload.old.id)
                        .eq('is_completed', false);
                }
                
                if (isTaskTabActive) loadDailyTasks(true);
                else showToast("Tugas Dihapus", "Sebuah tugas telah dihapus oleh admin.", "warning");
            }
        })
        // Listener tambahan jika ada penghapusan/perubahan langsung di tabel daily_task_logs
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'daily_task_logs',
            filter: `pic_id=eq.${user.id}`
        }, () => {
            const taskContent = UI.el('tab-content-tasks');
            if (taskContent && !taskContent.classList.contains('hidden')) {
                clearTimeout(realtimeLogReloadTimer);
                realtimeLogReloadTimer = setTimeout(() => loadDailyTasks(true), 350);
            }
        })
        .subscribe((status) => {
            if (status === 'SUBSCRIBED') console.log('Realtime Tasks Terhubung!');
        });
}

// 1. Tangani saat halaman "bangun" dari Back-Forward Cache
window.addEventListener('pageshow', (event) => {
    if (event.persisted && activeRealtimeUser) {
        console.log("Halaman dipulihkan dari cache. Menyambung ulang WebSocket...");
        initRealtimeTasks(activeRealtimeUser);
        
        // Refresh UI untuk berjaga-jaga jika ada tugas baru masuk saat koneksi tadi mati
        const taskContent = UI.el('tab-content-tasks');
        if (taskContent && !taskContent.classList.contains('hidden')) {
            loadDailyTasks();
        }
    }
});

// 2. Tangani saat layar HP mati lalu nyala, atau berpindah tab browser
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && activeRealtimeUser) {
        // Cek apakah koneksi websocket terputus/closed
        if (realtimeTaskSubscription && realtimeTaskSubscription.state !== 'joined') {
            console.log("Tab kembali aktif, menyambung ulang WebSocket...");
            initRealtimeTasks(activeRealtimeUser);
            
            // Refresh UI 
            const taskContent = UI.el('tab-content-tasks');
            if (taskContent && !taskContent.classList.contains('hidden')) {
                loadDailyTasks();
            }
        }
    }
});

function removeRealtimeTasks() {
    if (realtimeLogReloadTimer) {
        clearTimeout(realtimeLogReloadTimer);
        realtimeLogReloadTimer = null;
    }
    if (realtimeTaskSubscription) {
        supabaseClient.removeChannel(realtimeTaskSubscription);
        realtimeTaskSubscription = null;
    }
}
