// Motor de Ejercicios v2 (5 Mecánicas + Comprensión Lectora + Cola de Fallos)

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

export const startExerciseSession = ({ theme, exercises, isExam, passPercent = 100, onComplete, onExit }) => {
    let queue = exercises.map((ex, idx) => ({ ...ex, _uid: idx }));
    const totalInitial = queue.length;
    let completedCount = 0;
    let examErrors = 0;

    const appView = document.getElementById('app-view');

    const nextStep = (wasCorrect, currentItem) => {
        if (wasCorrect) {
            completedCount++;
        } else {
            if (isExam) {
                examErrors++;
            } else {
                queue.push({ ...currentItem, _retry: true });
            }
        }

        if (queue.length === 0) {
            const scorePercent = totalInitial > 0
                ? Math.round(((totalInitial - examErrors) / totalInitial) * 100)
                : 100;
            const passed = isExam ? scorePercent >= passPercent : true;
            return onComplete({ passed, errors: examErrors, scorePercent, passPercent });
        }
        renderCurrent();
    };

    const showFeedbackPanel = (isCorrect, title, explanation, onContinue) => {
        const existing = document.getElementById('feedback-panel');
        if (existing) existing.remove();

        const panel = document.createElement('div');
        panel.id = 'feedback-panel';
        const colorClasses = isCorrect
            ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
            : 'bg-rose-50 border-rose-500 text-rose-900';
        const btnClasses = isCorrect
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
            : 'bg-rose-600 hover:bg-rose-700 text-white';

        panel.className = `fixed bottom-0 left-0 right-0 max-w-3xl mx-auto border-t-2 ${colorClasses} p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl z-50 rounded-t-3xl fade-in`;
        panel.innerHTML = `
            <div class="space-y-3">
                <div class="flex items-start gap-2.5">
                    <i data-lucide="${isCorrect ? 'check-circle-2' : 'alert-circle'}" class="w-6 h-6 shrink-0 mt-0.5"></i>
                    <div>
                        <h3 class="font-bold text-base">${title}</h3>
                        ${explanation ? `<p class="text-sm mt-1 leading-relaxed opacity-90">${explanation}</p>` : ''}
                    </div>
                </div>
                <button id="btn-feedback-continue" class="w-full py-3.5 rounded-2xl font-bold shadow-sm active:scale-[0.98] transition-all ${btnClasses}">
                    ${isCorrect ? 'Continuar' : (isExam ? 'Siguiente pregunta' : 'Entendido (volverá al final)')}
                </button>
            </div>
        `;
        document.body.appendChild(panel);
        lucide.createIcons({ root: panel });

        document.getElementById('btn-feedback-continue').addEventListener('click', () => {
            panel.remove();
            onContinue();
        });
    };

    const renderHeader = (badgeText, badgeColor, isRetry) => {
        const pct = Math.min(100, Math.round((completedCount / totalInitial) * 100));
        return `
            <header class="mb-5 space-y-3">
                <div class="flex items-center justify-between">
                    <button id="btn-quit-ex" class="p-2 text-slate-400 hover:text-slate-700 bg-white rounded-full shadow-sm border border-slate-200 active:scale-95">
                        <i data-lucide="x" class="w-5 h-5"></i>
                    </button>
                    <div class="flex items-center gap-2">
                        <span class="text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${badgeColor}">${badgeText}</span>
                        ${isRetry ? '<span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">Repaso</span>' : ''}
                    </div>
                    <span class="text-xs font-mono font-bold text-slate-500">${completedCount}/${totalInitial}</span>
                </div>
                <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div class="h-full ${isExam ? 'bg-amber-500' : 'bg-indigo-600'} transition-all duration-300" style="width: ${pct}%"></div>
                </div>
            </header>
        `;
    };

    const attachQuit = () => {
        document.getElementById('btn-quit-ex').addEventListener('click', () => {
            const panel = document.getElementById('feedback-panel');
            if (panel) panel.remove();
            onExit();
        });
    };

    const renderCurrent = () => {
        const item = queue.shift();
        if (item.type === 'transform') renderTransform(item);
        else if (item.type === 'dialogue') renderDialogue(item);
        else if (item.type === 'error_hunt') renderErrorHunt(item);
        else if (item.type === 'spatial') renderSpatial(item);
        else if (item.type === 'scramble') renderScramble(item);
        else if (item.type === 'reading') renderReading(item);
    };

    // --- 1. TRANSFORMACIÓN ACTIVA ---
    const renderTransform = (item) => {
        const options = shuffle(item.options);
        appView.innerHTML = `
            <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                ${renderHeader('Transformación', 'bg-indigo-50 text-indigo-700', item._retry)}
                <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm mb-4 space-y-2">
                    <p class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Frase base</p>
                    <p class="text-2xl font-bold text-slate-800 leading-relaxed">${item.base_ja}</p>
                    ${item.base_romaji ? `<p class="romaji-text text-xs font-mono text-slate-500">${item.base_romaji}</p>` : ''}
                    ${item.base_es ? `<p class="es-text text-sm text-slate-600">${item.base_es}</p>` : ''}
                </div>
                <div class="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl mb-5 flex items-center gap-3">
                    <i data-lucide="wand-2" class="w-5 h-5 text-indigo-600 shrink-0"></i>
                    <p class="font-bold text-indigo-900 text-sm">${item.instruction}</p>
                </div>
                <div class="space-y-3" id="opt-list">
                    ${options.map((opt, i) => `
                        <button class="opt-btn w-full bg-white border-2 border-slate-200 p-4 rounded-2xl text-left shadow-sm hover:border-indigo-400 active:scale-[0.99] transition-all" data-idx="${i}">
                            <div class="text-xl font-bold text-slate-800 leading-relaxed">${opt.ja}</div>
                            ${opt.romaji ? `<div class="romaji-text text-xs font-mono text-slate-500 mt-1">${opt.romaji}</div>` : ''}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        lucide.createIcons();
        attachQuit();

        const btns = document.querySelectorAll('.opt-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', function () {
                btns.forEach(b => b.disabled = true);
                const chosen = options[parseInt(this.dataset.idx)];
                const isCorrect = chosen.correct === true;
                this.classList.replace('border-slate-200', isCorrect ? 'border-emerald-500' : 'border-rose-500');
                this.classList.add(isCorrect ? 'bg-emerald-50' : 'bg-rose-50');
                if (!isCorrect) {
                    const correctIdx = options.findIndex(o => o.correct);
                    if (correctIdx >= 0) btns[correctIdx].classList.add('border-emerald-500', 'bg-emerald-50');
                }
                showFeedbackPanel(
                    isCorrect,
                    isCorrect ? '¡Transformación perfecta!' : 'Revisa la transformación',
                    item.explanation,
                    () => nextStep(isCorrect, item)
                );
            });
        });
    };

    // --- 2. DIÁLOGO CON HUECO ---
    const renderDialogue = (item) => {
        const options = shuffle(item.options);
        const promptB = item.b_ja.replace('[?]', `<span class="inline-block min-w-[3.2rem] px-2 mx-1 border-b-2 border-dashed border-indigo-400 bg-indigo-50 text-indigo-600 text-center font-extrabold rounded-t">___</span>`);

        appView.innerHTML = `
            <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                ${renderHeader('Diálogo en Contexto', 'bg-sky-50 text-sky-700', item._retry)}
                ${item.context ? `<p class="text-xs font-semibold text-slate-500 text-center mb-3">${item.context}</p>` : ''}
                <div class="space-y-3 mb-6">
                    <div class="bg-slate-100 p-4 rounded-2xl rounded-tl-sm border border-slate-200 max-w-[90%]">
                        <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Persona A</span>
                        <p class="text-xl font-bold text-slate-800 leading-relaxed">${item.a_ja}</p>
                        ${item.a_romaji ? `<p class="romaji-text text-xs font-mono text-slate-500 mt-1">${item.a_romaji}</p>` : ''}
                        ${item.a_es ? `<p class="es-text text-xs text-slate-600 mt-0.5">${item.a_es}</p>` : ''}
                    </div>
                    <div class="bg-white p-4 rounded-2xl rounded-tr-sm border-2 border-indigo-200 shadow-sm max-w-[90%] ml-auto">
                        <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-500 block mb-1">Persona B (Completa)</span>
                        <p class="text-xl font-bold text-slate-900 leading-relaxed">${promptB}</p>
                        ${item.b_romaji ? `<p class="romaji-text text-xs font-mono text-slate-500 mt-1">${item.b_romaji}</p>` : ''}
                        ${item.b_es ? `<p class="es-text text-xs text-slate-600 mt-0.5">${item.b_es}</p>` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    ${options.map((opt, i) => `
                        <button class="opt-btn bg-white border-2 border-slate-200 p-4 rounded-2xl text-center shadow-sm hover:border-indigo-400 active:scale-95 transition-all" data-idx="${i}">
                            <div class="text-xl font-bold text-slate-800">${opt.ja}</div>
                            ${opt.romaji ? `<div class="romaji-text text-xs font-mono text-slate-500 mt-1">${opt.romaji}</div>` : ''}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        lucide.createIcons();
        attachQuit();

        const btns = document.querySelectorAll('.opt-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', function () {
                btns.forEach(b => b.disabled = true);
                const chosen = options[parseInt(this.dataset.idx)];
                const isCorrect = chosen.correct === true;
                this.classList.replace('border-slate-200', isCorrect ? 'border-emerald-500' : 'border-rose-500');
                this.classList.add(isCorrect ? 'bg-emerald-50' : 'bg-rose-50');
                if (!isCorrect) {
                    const correctIdx = options.findIndex(o => o.correct);
                    if (correctIdx >= 0) btns[correctIdx].classList.add('border-emerald-500', 'bg-emerald-50');
                }
                showFeedbackPanel(
                    isCorrect,
                    isCorrect ? '¡Respuesta natural!' : 'No encaja en el diálogo',
                    item.explanation,
                    () => nextStep(isCorrect, item)
                );
            });
        });
    };

    // --- 3. CAZADOR DE ERRORES ---
    const renderErrorHunt = (item) => {
        let step = 1; // 1 = encontrar la pieza rota, 2 = elegir la corrección
        const corrections = shuffle(item.corrections);

        const draw = () => {
            appView.innerHTML = `
                <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                    ${renderHeader('Cazador de Errores', 'bg-rose-50 text-rose-700', item._retry)}
                    <div class="text-center mb-5">
                        <p class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Intención en español</p>
                        <h2 class="text-lg font-bold text-slate-800">${item.target_es}</h2>
                    </div>

                    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm mb-6">
                        <p class="text-xs font-bold ${step === 1 ? 'text-rose-600' : 'text-emerald-600'} uppercase tracking-wider mb-4 text-center">
                            ${step === 1 ? 'Paso 1: Toca la pieza con el error' : 'Paso 2: Elige cómo corregirla'}
                        </p>
                        <div class="flex flex-wrap gap-2 justify-center items-center">
                            ${item.segments.map((seg, i) => {
                                const isTarget = i === item.error_index;
                                let cls = 'bg-slate-50 border-slate-200 text-slate-800';
                                if (step === 2 && isTarget) cls = 'bg-rose-100 border-rose-500 text-rose-800 line-through';
                                return `
                                    <button class="seg-btn px-3.5 py-2.5 rounded-xl border-2 text-xl font-bold transition-all active:scale-95 ${cls}" data-idx="${i}" ${step === 2 ? 'disabled' : ''}>
                                        <div>${seg.ja}</div>
                                        ${seg.romaji ? `<div class="romaji-text text-[11px] font-mono text-slate-500 font-normal">${seg.romaji}</div>` : ''}
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    ${step === 2 ? `
                        <div class="grid grid-cols-2 gap-3 fade-in">
                            ${corrections.map((opt, i) => `
                                <button class="corr-btn bg-white border-2 border-slate-200 p-4 rounded-2xl text-center shadow-sm hover:border-indigo-400 active:scale-95 transition-all" data-idx="${i}">
                                    <div class="text-xl font-bold text-slate-800">${opt.ja}</div>
                                    ${opt.romaji ? `<div class="romaji-text text-xs font-mono text-slate-500 mt-1">${opt.romaji}</div>` : ''}
                                </button>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
            lucide.createIcons();
            attachQuit();

            if (step === 1) {
                document.querySelectorAll('.seg-btn').forEach(btn => {
                    btn.addEventListener('click', function () {
                        const idx = parseInt(this.dataset.idx);
                        if (idx === item.error_index) {
                            step = 2;
                            draw();
                        } else {
                            this.classList.add('animate-shake', 'border-amber-400', 'bg-amber-50');
                            setTimeout(() => this.classList.remove('animate-shake', 'border-amber-400', 'bg-amber-50'), 400);
                            if (isExam) {
                                // En examen fallar el paso 1 cuenta como fallo
                                showFeedbackPanel(false, 'Esa pieza era correcta', item.explanation, () => nextStep(false, item));
                            }
                        }
                    });
                });
            } else {
                const cBtns = document.querySelectorAll('.corr-btn');
                cBtns.forEach(btn => {
                    btn.addEventListener('click', function () {
                        cBtns.forEach(b => b.disabled = true);
                        const chosen = corrections[parseInt(this.dataset.idx)];
                        const isCorrect = chosen.correct === true;
                        this.classList.replace('border-slate-200', isCorrect ? 'border-emerald-500' : 'border-rose-500');
                        this.classList.add(isCorrect ? 'bg-emerald-50' : 'bg-rose-50');
                        if (!isCorrect) {
                            const ci = corrections.findIndex(c => c.correct);
                            if (ci >= 0) cBtns[ci].classList.add('border-emerald-500', 'bg-emerald-50');
                        }
                        showFeedbackPanel(
                            isCorrect,
                            isCorrect ? '¡Error cazado y corregido!' : 'Corrección incorrecta',
                            item.explanation,
                            () => nextStep(isCorrect, item)
                        );
                    });
                });
            }
        };
        draw();
    };

    // --- 4. MAPA ESPACIAL (KO-SO-A-DO) ---
    const renderSpatial = (item) => {
        const options = shuffle(item.options);
        const pos = item.position; // 'near_me' | 'near_you' | 'far' | 'unknown'
        const targetIcon = item.target_icon || 'package';
        const targetLabel = item.target_label || 'Objeto';

        const badge = (label, active, color) => `
            <div class="flex flex-col items-center gap-1 ${active ? 'scale-110' : 'opacity-40'} transition-all">
                <div class="w-11 h-11 rounded-2xl ${color} flex items-center justify-center shadow-sm">
                    <i data-lucide="${targetIcon}" class="w-5 h-5"></i>
                </div>
                <span class="text-[10px] font-bold uppercase">${label}</span>
            </div>
        `;

        const sentenceHtml = item.ja_template.replace('[?]', `<span class="inline-block min-w-[3.2rem] px-2 mx-1 border-b-2 border-dashed border-amber-400 bg-amber-50 text-amber-700 text-center font-extrabold rounded-t">___</span>`);

        appView.innerHTML = `
            <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                ${renderHeader('Situación Espacial', 'bg-amber-50 text-amber-700', item._retry)}
                
                <!-- Esquema Visual -->
                <div class="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm mb-5">
                    <p class="text-xs font-bold text-slate-400 uppercase tracking-widest text-center mb-4">${item.scene_hint}</p>
                    <div class="grid grid-cols-3 items-center text-center bg-slate-50 rounded-2xl p-4 border border-slate-100">
                        <div class="flex flex-col items-center gap-2">
                            <div class="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">TÚ</div>
                            ${pos === 'near_me' ? badge(targetLabel, true, 'bg-amber-100 text-amber-700 border-2 border-amber-400') : '<div class="h-11"></div>'}
                        </div>
                        <div class="flex flex-col items-center gap-2">
                            <div class="w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center font-bold text-xs shadow-sm">OTRO</div>
                            ${pos === 'near_you' ? badge(targetLabel, true, 'bg-amber-100 text-amber-700 border-2 border-amber-400') : '<div class="h-11"></div>'}
                        </div>
                        <div class="flex flex-col items-center gap-2">
                            <div class="w-10 h-10 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-[10px]">LEJOS</div>
                            ${pos === 'far' ? badge(targetLabel, true, 'bg-amber-100 text-amber-700 border-2 border-amber-400') : (pos === 'unknown' ? badge('¿Cuál/Dónde?', true, 'bg-purple-100 text-purple-700 border-2 border-purple-400') : '<div class="h-11"></div>')}
                        </div>
                    </div>
                </div>

                <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm text-center mb-5">
                    <p class="text-2xl font-bold text-slate-900 leading-relaxed">${sentenceHtml}</p>
                    ${item.romaji ? `<p class="romaji-text text-xs font-mono text-slate-500 mt-2">${item.romaji}</p>` : ''}
                    ${item.es ? `<p class="es-text text-sm text-slate-600 mt-1">${item.es}</p>` : ''}
                </div>

                <div class="grid grid-cols-2 gap-3">
                    ${options.map((opt, i) => `
                        <button class="opt-btn bg-white border-2 border-slate-200 p-4 rounded-2xl text-center shadow-sm hover:border-amber-400 active:scale-95 transition-all" data-idx="${i}">
                            <div class="text-xl font-bold text-slate-800">${opt.ja}</div>
                            ${opt.romaji ? `<div class="romaji-text text-xs font-mono text-slate-500 mt-1">${opt.romaji}</div>` : ''}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        lucide.createIcons();
        attachQuit();

        const btns = document.querySelectorAll('.opt-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', function () {
                btns.forEach(b => b.disabled = true);
                const chosen = options[parseInt(this.dataset.idx)];
                const isCorrect = chosen.correct === true;
                this.classList.replace('border-slate-200', isCorrect ? 'border-emerald-500' : 'border-rose-500');
                this.classList.add(isCorrect ? 'bg-emerald-50' : 'bg-rose-50');
                if (!isCorrect) {
                    const ci = options.findIndex(o => o.correct);
                    if (ci >= 0) btns[ci].classList.add('border-emerald-500', 'bg-emerald-50');
                }
                showFeedbackPanel(
                    isCorrect,
                    isCorrect ? '¡Posición exacta!' : 'Revisa la distancia o si lleva sustantivo',
                    item.explanation,
                    () => nextStep(isCorrect, item)
                );
            });
        });
    };

    // --- 5. CONSTRUCTOR DE FRASES (SCRAMBLE CON FURIGANA/ROMAJI) ---
    const renderScramble = (item) => {
        const allTiles = shuffle([
            ...item.expected,
            ...(item.distractors || [])
        ]);

        appView.innerHTML = `
            <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                ${renderHeader('Constructor de Frases', 'bg-emerald-50 text-emerald-700', item._retry)}
                <div class="text-center mb-6">
                    <p class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Construye en japonés</p>
                    <h2 class="text-xl font-bold text-slate-900">${item.es}</h2>
                </div>

                <div id="drop-zone" class="min-h-[88px] bg-white border-2 border-dashed border-slate-300 rounded-2xl p-3.5 mb-5 flex flex-wrap gap-2 items-center justify-center"></div>

                <div id="tile-bank" class="flex flex-wrap gap-2 justify-center mb-6">
                    ${allTiles.map((t, i) => `
                        <button class="scramble-tile bg-white border-2 border-slate-200 shadow-sm rounded-xl py-2.5 px-4 text-center active:scale-95 transition-transform" data-key="${t.key}">
                            <div class="text-lg font-bold text-slate-800">${t.ja}</div>
                            ${t.romaji ? `<div class="romaji-text text-[11px] font-mono text-slate-500">${t.romaji}</div>` : ''}
                        </button>
                    `).join('')}
                </div>

                <button id="btn-check-scramble" class="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold shadow-md active:scale-[0.98] transition-all opacity-40 pointer-events-none">
                    Comprobar
                </button>
            </div>
        `;
        lucide.createIcons();
        attachQuit();

        const dropZone = document.getElementById('drop-zone');
        const tileBank = document.getElementById('tile-bank');
        const btnCheck = document.getElementById('btn-check-scramble');

        document.querySelectorAll('.scramble-tile').forEach(tile => {
            tile.addEventListener('click', function () {
                if (this.parentElement === tileBank) dropZone.appendChild(this);
                else tileBank.appendChild(this);
                btnCheck.classList.toggle('opacity-40', dropZone.children.length === 0);
                btnCheck.classList.toggle('pointer-events-none', dropZone.children.length === 0);
            });
        });

        btnCheck.addEventListener('click', () => {
            btnCheck.disabled = true;
            const userKeys = Array.from(dropZone.children).map(el => el.dataset.key).join('');
            const expectedKeys = item.expected.map(t => t.key).join('');
            const isCorrect = userKeys === expectedKeys;

            showFeedbackPanel(
                isCorrect,
                isCorrect ? '¡Estructura impecable!' : 'Orden o piezas incorrectas',
                item.explanation,
                () => nextStep(isCorrect, item)
            );
        });
    };

    // --- 6. LECTURA COMPRENSIVA (EXÁMENES) ---
    const renderReading = (item) => {
        let qIdx = 0;
        let hadMistakeInReading = false;

        const drawQ = () => {
            if (qIdx >= item.questions.length) {
                return nextStep(!hadMistakeInReading, item);
            }
            const q = item.questions[qIdx];
            const opts = shuffle(q.options);

            appView.innerHTML = `
                <div class="fade-in max-w-xl mx-auto w-full pt-2 pb-28 flex flex-col">
                    ${renderHeader('Comprensión Lectora', 'bg-purple-50 text-purple-700', item._retry)}
                    <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm mb-5">
                        <p class="text-lg leading-loose font-medium text-slate-800">${item.ja_text}</p>
                        ${item.romaji_support ? `<p class="romaji-text text-xs font-mono text-slate-500 mt-3 pt-3 border-t border-slate-100">${item.romaji_support}</p>` : ''}
                        ${item.es_support ? `<p class="es-text text-xs text-slate-600 mt-2">${item.es_support}</p>` : ''}
                    </div>
                    <p class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Pregunta ${qIdx + 1}/${item.questions.length}</p>
                    <h2 class="text-lg font-bold text-slate-900 mb-4">${q.question}</h2>
                    <div class="space-y-2.5">
                        ${opts.map((o, i) => `
                            <button class="rc-btn w-full bg-white border-2 border-slate-200 p-4 rounded-xl text-left font-bold text-slate-700 shadow-sm hover:border-purple-400 active:scale-[0.99] transition-all" data-ans="${o}">${o}</button>
                        `).join('')}
                    </div>
                </div>
            `;
            lucide.createIcons();
            attachQuit();

            const btns = document.querySelectorAll('.rc-btn');
            btns.forEach(btn => {
                btn.addEventListener('click', function () {
                    btns.forEach(b => b.disabled = true);
                    const isCorrect = this.dataset.ans === q.expected;
                    if (!isCorrect) hadMistakeInReading = true;
                    this.classList.replace('border-slate-200', isCorrect ? 'border-emerald-500' : 'border-rose-500');
                    this.classList.add(isCorrect ? 'bg-emerald-50' : 'bg-rose-50');
                    if (!isCorrect) {
                        const c = Array.from(btns).find(b => b.dataset.ans === q.expected);
                        if (c) c.classList.add('border-emerald-500', 'bg-emerald-50');
                    }
                    setTimeout(() => { qIdx++; drawQ(); }, isCorrect ? 700 : 1600);
                });
            });
        };
        drawQ();
    };

    renderCurrent();
};