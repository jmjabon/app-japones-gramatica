import { loadProgress, saveProgress, toggleBookmark, exportProgress, importProgress } from './storage.js';
import { startExerciseSession } from './exercises.js';

let appState = loadProgress();
let levelsCatalog = [];
let grammarData = [];

const LEVEL_STYLES = {
    indigo: { pill: 'bg-indigo-600 text-white shadow-sm', text: 'text-indigo-600', bar: 'bg-indigo-600' },
    emerald: { pill: 'bg-emerald-600 text-white shadow-sm', text: 'text-emerald-600', bar: 'bg-emerald-600' },
    amber: { pill: 'bg-amber-500 text-white shadow-sm', text: 'text-amber-600', bar: 'bg-amber-500' },
    rose: { pill: 'bg-rose-600 text-white shadow-sm', text: 'text-rose-600', bar: 'bg-rose-600' },
    slate: { pill: 'bg-slate-800 text-white shadow-sm', text: 'text-slate-700', bar: 'bg-slate-800' }
};

const getActiveLevel = () =>
    levelsCatalog.find(l => l.id === appState.current_level) || levelsCatalog[0];

const isLevelUnlocked = (lvl) =>
    !lvl.requires_theme || appState.completed_themes.includes(lvl.requires_theme);

const initApp = async () => {
    lucide.createIcons();
    setupToggles();
    setupSettingsModal();

    try {
        const res = await fetch(`./data/levels.json?t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status} al buscar ./data/levels.json`);
        levelsCatalog = await res.json();
    } catch (err) {
        console.error(err);
        document.getElementById('app-view').innerHTML =
            `<p class="text-rose-500 font-bold mt-10 text-center">No se pudo cargar data/levels.json.<br><span class="text-xs font-mono text-slate-500">${err.message}</span></p>`;
        return;
    }

    // Si el nivel guardado está bloqueado, vuelve a N5
    const active = getActiveLevel();
    if (active && !isLevelUnlocked(active)) {
        appState.current_level = 'n5';
        saveProgress(appState);
    }

    await loadActiveLevelData();
};

const loadActiveLevelData = async () => {
    const level = getActiveLevel();
    const files = Array.isArray(level?.blocks) ? level.blocks : [];

    if (files.length === 0) {
        grammarData = [];
        return renderDashboard();
    }

    try {
        const results = await Promise.all(
            files.map(async (file) => {
                const res = await fetch(`${file}?t=${Date.now()}`);
                if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${file}`);
                const parsed = await res.json();
                return Array.isArray(parsed) ? parsed : [parsed];
            })
        );
        grammarData = results.flat();
    } catch (err) {
        console.error(err);
        grammarData = [];
    }
    renderDashboard();
};

const setupToggles = () => {
    const body = document.body;
    ['toggle-furigana', 'toggle-romaji', 'toggle-es'].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', (e) => {
            const className = id.replace('toggle-', 'show-');
            body.classList.toggle(className);
            const active = body.classList.contains(className);
            e.currentTarget.classList.toggle('opacity-40', !active);
        });
    });
};

// Genera una batería aleatoria desde los bloques indicados para un Simulacro
const buildMockExercises = (theme) => {
    const sourceSet = new Set(theme.source_blocks || []);
    const pool = grammarData
        .filter(b => sourceSet.has(b.block_id))
        .flatMap(b => b.themes || [])
        .filter(t => !t.type) // Solo temas normales
        .flatMap(t => t.exercises || []);

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, theme.question_count || 15);
};

// --- DASHBOARD MULTINIVEL (N5 - N1) ---
const renderDashboard = () => {
    const level = getActiveLevel();
    const style = LEVEL_STYLES[level.color] || LEVEL_STYLES.indigo;

    const allThemes = grammarData.flatMap(b => b.themes || []);
    const completedInLevel = allThemes.filter(t => appState.completed_themes.includes(t.theme_id)).length;
    const pct = allThemes.length > 0 ? Math.round((completedInLevel / allThemes.length) * 100) : 0;

    const levelBarHtml = `
        <div class="bg-slate-200/80 p-1 rounded-2xl grid grid-cols-5 gap-1">
            ${levelsCatalog.map(lvl => {
                const isActive = lvl.id === level.id;
                const unlocked = isLevelUnlocked(lvl);
                const s = LEVEL_STYLES[lvl.color] || LEVEL_STYLES.indigo;
                return `
                    <button class="lvl-btn py-2 rounded-xl text-xs font-extrabold transition-all active:scale-95 flex items-center justify-center gap-1 ${isActive ? s.pill : (unlocked ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 opacity-60')}" data-lvl="${lvl.id}" data-unlocked="${unlocked}">
                        ${!unlocked ? '<i data-lucide="lock" class="w-3 h-3"></i>' : ''}
                        <span>${lvl.label}</span>
                    </button>
                `;
            }).join('')}
        </div>
    `;

    const headerCardHtml = `
        <div class="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
                <div>
                    <span class="text-[11px] font-bold uppercase tracking-widest ${style.text}">JLPT ${level.label}</span>
                    <h2 class="text-xl font-extrabold text-slate-900">${level.subtitle}</h2>
                </div>
                <span class="text-sm font-extrabold ${style.text} bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">${pct}%</span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${style.bar} transition-all duration-500" style="width: ${pct}%"></div>
            </div>
        </div>
    `;

    let blocksHtml = '';
    if (grammarData.length === 0) {
        blocksHtml = `
            <div class="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-10 text-center space-y-2">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                    <i data-lucide="layers" class="w-6 h-6"></i>
                </div>
                <h3 class="font-bold text-slate-800">Nivel ${level.label} desbloqueado</h3>
                <p class="text-sm text-slate-500">Añade bloques en <code>data/levels.json</code> para empezar a estudiar este nivel.</p>
            </div>
        `;
    } else {
        let isPreviousBlockCleared = true;

        grammarData.forEach(block => {
            const normalThemes = block.themes.filter(t => !t.type);
            const completedNormal = normalThemes.filter(t => appState.completed_themes.includes(t.theme_id)).length;
            const mockThemes = block.themes.filter(t => t.type === 'mock');
            const completedMocks = mockThemes.filter(t => appState.completed_themes.includes(t.theme_id)).length;
            let previousThemeCompleted = true;

            blocksHtml += `
                <section class="space-y-3">
                    <h3 class="font-extrabold text-lg text-slate-900 px-1 ${!isPreviousBlockCleared ? 'opacity-40' : ''}">${block.block_title}</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            `;

            block.themes.forEach(theme => {
                const isCompleted = appState.completed_themes.includes(theme.theme_id);
                const isBookmarked = appState.bookmarks.includes(theme.theme_id);

                if (theme.type === 'checkpoint') {
                    const isLocked = !isPreviousBlockCleared || completedNormal < normalThemes.length;
                    blocksHtml += `
                        <div class="theme-card md:col-span-2 p-5 rounded-2xl border-2 ${isLocked ? 'border-slate-200 bg-slate-50 opacity-50' : 'border-amber-400 bg-gradient-to-r from-amber-50 to-orange-50 shadow-sm cursor-pointer active:scale-[0.99]'} transition-all flex items-center justify-between" data-id="${theme.theme_id}" data-locked="${isLocked}">
                            <div>
                                <h4 class="font-bold ${isLocked ? 'text-slate-500' : 'text-amber-800'} flex items-center gap-2 text-base">
                                    <i data-lucide="${isLocked ? 'lock' : 'award'}" class="w-5 h-5"></i>
                                    ${theme.theme_title}
                                </h4>
                                <p class="text-xs ${isLocked ? 'text-slate-400' : 'text-amber-700'} mt-1 font-semibold">
                                    ${isLocked ? 'Completa todos los temas del bloque primero' : 'Exige 100% de aciertos para desbloquear el siguiente bloque'}
                                </p>
                            </div>
                            ${isCompleted ? '<span class="bg-amber-500 text-white p-1.5 rounded-full"><i data-lucide="check-check" class="w-4 h-4"></i></span>' : ''}
                        </div>
                    `;
                    isPreviousBlockCleared = isCompleted;
                } else if (theme.type === 'mock') {
                    const isLocked = !isPreviousBlockCleared;
                    const passReq = theme.pass_percent || 80;
                    blocksHtml += `
                        <div class="theme-card bg-white p-5 rounded-2xl border-2 ${isLocked ? 'border-slate-100 bg-slate-50 opacity-50' : 'border-violet-200 hover:border-violet-400 shadow-sm cursor-pointer active:scale-[0.98]'} transition-all" data-id="${theme.theme_id}" data-locked="${isLocked}">
                            <div class="flex justify-between items-start gap-2">
                                <h4 class="font-bold ${isLocked ? 'text-slate-500' : 'text-violet-900'} flex items-center gap-2 text-base">
                                    <i data-lucide="${isLocked ? 'lock' : 'shuffle'}" class="w-4 h-4 ${isLocked ? 'text-slate-400' : 'text-violet-600'} shrink-0"></i>
                                    <span>${theme.theme_title}</span>
                                </h4>
                                ${isCompleted ? '<span class="bg-violet-100 text-violet-700 p-1 rounded-full shrink-0"><i data-lucide="check" class="w-3.5 h-3.5"></i></span>' : ''}
                            </div>
                            <p class="text-xs text-slate-500 mt-2">
                                ${isLocked ? 'Supera el Bloque 12 para desbloquear' : `${theme.question_count || 15} preguntas aleatorias · Aprobado ≥ ${passReq}%`}
                            </p>
                        </div>
                    `;
                } else if (theme.type === 'final_exam') {
                    const isLocked = !isPreviousBlockCleared || completedMocks < mockThemes.length;
                    const passReq = theme.pass_percent || 90;
                    blocksHtml += `
                        <div class="theme-card md:col-span-2 p-6 rounded-3xl border-2 ${isLocked ? 'border-slate-200 bg-slate-50 opacity-50' : 'border-emerald-500 bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 shadow-md cursor-pointer active:scale-[0.99]'} transition-all flex items-center justify-between" data-id="${theme.theme_id}" data-locked="${isLocked}">
                            <div>
                                <span class="text-[10px] font-extrabold uppercase tracking-widest ${isLocked ? 'text-slate-400' : 'text-emerald-700'}">Certificación de Nivel</span>
                                <h4 class="font-extrabold ${isLocked ? 'text-slate-500' : 'text-slate-900'} flex items-center gap-2 text-lg mt-0.5">
                                    <i data-lucide="${isLocked ? 'lock' : 'trophy'}" class="w-5 h-5 ${isLocked ? 'text-slate-400' : 'text-emerald-600'}"></i>
                                    ${theme.theme_title}
                                </h4>
                                <p class="text-xs ${isLocked ? 'text-slate-400' : 'text-emerald-800'} mt-1 font-semibold">
                                    ${isLocked ? `Aprueba los ${mockThemes.length} simulacros para desbloquear` : `Nota mínima ${passReq}% · ${theme.unlock_label || 'Desbloquea el siguiente nivel'}`}
                                </p>
                            </div>
                            ${isCompleted ? '<span class="bg-emerald-600 text-white p-2 rounded-full shadow-sm"><i data-lucide="crown" class="w-5 h-5"></i></span>' : ''}
                        </div>
                    `;
                } else {
                    const isLocked = !isPreviousBlockCleared || !previousThemeCompleted;
                    const exCount = theme.exercises ? theme.exercises.length : 0;
                    blocksHtml += `
                        <div class="theme-card bg-white p-5 rounded-2xl border ${isLocked ? 'border-slate-100 bg-slate-50 opacity-50' : 'border-slate-200 hover:border-indigo-300 shadow-sm cursor-pointer active:scale-[0.98]'} transition-all relative overflow-hidden" data-id="${theme.theme_id}" data-locked="${isLocked}">
                            ${isBookmarked ? '<div class="absolute top-0 right-3 w-3.5 h-5 bg-amber-400 rounded-b"></div>' : ''}
                            <div class="flex justify-between items-start gap-2">
                                <h4 class="font-bold text-slate-800 flex items-center gap-2 text-base">
                                    <i data-lucide="${isLocked ? 'lock' : 'book-open'}" class="w-4 h-4 ${isLocked ? 'text-slate-400' : style.text} shrink-0"></i>
                                    <span>${theme.theme_title}</span>
                                </h4>
                                ${isCompleted ? '<span class="bg-emerald-100 text-emerald-700 p-1 rounded-full shrink-0"><i data-lucide="check" class="w-3.5 h-3.5"></i></span>' : ''}
                            </div>
                            <p class="text-xs text-slate-500 mt-2">
                                ${isLocked ? 'Completa el tema anterior' : `${exCount} ejercicios de práctica`}
                            </p>
                        </div>
                    `;
                    previousThemeCompleted = isCompleted;
                }
            });

            blocksHtml += '</div></section>';
        });
    }

    document.getElementById('app-view').innerHTML = `
        <div class="space-y-6 fade-in pt-3 pb-12">
            ${levelBarHtml}
            ${headerCardHtml}
            ${blocksHtml}
        </div>
    `;
    lucide.createIcons();

    document.querySelectorAll('.lvl-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const newLvl = e.currentTarget.dataset.lvl;
            const unlocked = e.currentTarget.dataset.unlocked === 'true';
            if (!unlocked) {
                alert(`Supera el Examen Final del nivel anterior para desbloquear ${newLvl.toUpperCase()}.`);
                return;
            }
            if (newLvl !== appState.current_level) {
                appState.current_level = newLvl;
                saveProgress(appState);
                await loadActiveLevelData();
            }
        });
    });

    document.querySelectorAll('.theme-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.currentTarget.dataset.locked === 'true') return;
            const themeId = e.currentTarget.dataset.id;
            const theme = grammarData.flatMap(b => b.themes).find(t => t.theme_id === themeId);
            if (!theme) return;

            if (theme.type === 'checkpoint') {
                launchSession(theme, theme.items || [], true, 100);
            } else if (theme.type === 'mock') {
                const dynamicItems = buildMockExercises(theme);
                launchSession(theme, dynamicItems, true, theme.pass_percent || 80);
            } else if (theme.type === 'final_exam') {
                launchSession(theme, theme.items || [], true, theme.pass_percent || 90);
            } else {
                renderGuideMode(theme);
            }
        });
    });
};

// --- MODO GUÍA (TEORÍA + TRAMPA COMÚN) ---
const renderGuideMode = (theme) => {
    const isBookmarked = appState.bookmarks.includes(theme.theme_id);
    const examplesHtml = (theme.theory?.examples || []).map(ex => `
        <div class="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
            <div class="text-xl font-bold text-slate-800 leading-relaxed">${ex.ja}</div>
            ${ex.romaji ? `<div class="romaji-text text-xs font-mono text-slate-500 mt-1">${ex.romaji}</div>` : ''}
            ${ex.es ? `<div class="es-text text-sm font-medium text-slate-700 mt-1">${ex.es}</div>` : ''}
        </div>
    `).join('');

    const trapHtml = theme.theory?.common_trap ? `
        <section class="bg-amber-50 p-5 rounded-3xl border border-amber-200 space-y-2">
            <h3 class="font-bold text-amber-900 text-sm flex items-center gap-2">
                <i data-lucide="alert-triangle" class="w-4 h-4 text-amber-600"></i> Trampa común
            </h3>
            <p class="text-sm text-amber-900/90 leading-relaxed">${theme.theory.common_trap}</p>
        </section>
    ` : '';

    document.getElementById('app-view').innerHTML = `
        <div class="fade-in max-w-xl mx-auto w-full pt-3 pb-24 space-y-5">
            <header class="flex items-center justify-between bg-white p-3 rounded-2xl shadow-sm border border-slate-200">
                <button id="btn-back-dash" class="p-2 text-slate-500 hover:bg-slate-100 rounded-xl"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
                <h2 class="font-bold text-slate-800 truncate px-3 text-base">${theme.theme_title}</h2>
                <button id="btn-bookmark" class="p-2 rounded-xl ${isBookmarked ? 'text-amber-500 bg-amber-50' : 'text-slate-400 hover:bg-slate-100'}">
                    <i data-lucide="pin" class="w-5 h-5 ${isBookmarked ? 'fill-current' : ''}"></i>
                </button>
            </header>

            <section class="bg-indigo-900 rounded-3xl p-6 shadow-md text-center">
                <h3 class="text-indigo-200 font-bold text-[11px] uppercase tracking-widest mb-3">Fórmula Estructural</h3>
                <div class="bg-white p-4 rounded-2xl text-lg md:text-xl tracking-wide text-slate-900">
                    ${theme.theory?.formula || ''}
                </div>
            </section>

            <section class="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-2">
                <h3 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <i data-lucide="info" class="w-4 h-4 text-indigo-500"></i> Cómo funciona
                </h3>
                <div class="text-sm text-slate-600 leading-relaxed space-y-2">${theme.theory?.explanation || ''}</div>
            </section>

            ${trapHtml}

            <section class="space-y-3">
                <h3 class="font-bold text-slate-800 text-sm px-1">Ejemplos</h3>
                ${examplesHtml}
            </section>

            <button id="btn-start-practice" class="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold shadow-md hover:bg-slate-800 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                <i data-lucide="dumbbell" class="w-5 h-5"></i> Practicar (${(theme.exercises || []).length} ejercicios)
            </button>
        </div>
    `;
    lucide.createIcons();

    document.getElementById('btn-back-dash').addEventListener('click', renderDashboard);
    document.getElementById('btn-bookmark').addEventListener('click', () => {
        appState.bookmarks = toggleBookmark(theme.theme_id);
        renderGuideMode(theme);
    });
    document.getElementById('btn-start-practice').addEventListener('click', () => {
        launchSession(theme, theme.exercises || [], false, 100);
    });
};

const launchSession = (theme, exercises, isExam, passPercent = 100) => {
    if (!exercises.length) {
        alert('Aún no hay ejercicios cargados en este tema.');
        return;
    }
    startExerciseSession({
        theme,
        exercises,
        isExam,
        passPercent,
        onExit: () => (isExam ? renderDashboard() : renderGuideMode(theme)),
        onComplete: ({ passed, errors, scorePercent }) => {
            if (!passed) {
                alert(`Has sacado un ${scorePercent}% (${errors} fallo/s). Necesitas al menos un ${passPercent}% para superar esta prueba.`);
                return renderDashboard();
            }
            if (!appState.completed_themes.includes(theme.theme_id)) {
                appState.completed_themes.push(theme.theme_id);
                saveProgress(appState);
            }

            if (theme.type === 'final_exam') {
                alert(`¡ENHORABUENA! Has superado el Examen Final con un ${scorePercent}%. ${theme.unlock_label || 'Has desbloqueado el siguiente nivel.'}`);
            } else if (theme.type === 'mock') {
                alert(`¡Simulacro aprobado con un ${scorePercent}%!`);
            } else if (theme.type === 'checkpoint') {
                alert('¡Examen superado al 100%! Has desbloqueado el siguiente bloque.');
            } else {
                alert('¡Tema dominado! Siguiente punto desbloqueado.');
            }
            renderDashboard();
        }
    });
};

// --- MODAL DE AJUSTES (EXPORTAR / IMPORTAR JSON) ---
const setupSettingsModal = () => {
    document.getElementById('btn-settings')?.addEventListener('click', () => {
        if (document.getElementById('settings-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'settings-modal';
        modal.className = 'fixed inset-0 z-[100] flex items-end md:items-center justify-center';
        modal.innerHTML = `
            <div id="settings-overlay" class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"></div>
            <div class="relative w-full md:w-[400px] bg-white rounded-t-3xl md:rounded-3xl shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] fade-in">
                <div class="flex justify-between items-center mb-5">
                    <h2 class="text-lg font-bold text-slate-900">Ajustes y Respaldo</h2>
                    <button id="btn-close-settings" class="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-500"><i data-lucide="x" class="w-4 h-4"></i></button>
                </div>
                <div class="space-y-3">
                    <button id="btn-modal-export" class="w-full p-4 bg-white border-2 border-slate-100 rounded-2xl flex items-center gap-4 hover:border-indigo-200 active:scale-95 transition-all">
                        <i data-lucide="download" class="text-indigo-600"></i>
                        <div class="text-left"><p class="font-bold text-slate-800 text-sm">Exportar Progreso</p><p class="text-xs text-slate-500">Guardar archivo JSON</p></div>
                    </button>
                    <button id="btn-modal-import" class="w-full p-4 bg-white border-2 border-slate-100 rounded-2xl flex items-center gap-4 hover:border-emerald-200 active:scale-95 transition-all">
                        <i data-lucide="upload" class="text-emerald-600"></i>
                        <div class="text-left"><p class="font-bold text-slate-800 text-sm">Restaurar Progreso</p><p class="text-xs text-slate-500">Cargar JSON de respaldo</p></div>
                    </button>
                    <input type="file" id="file-import-hidden" accept=".json" class="hidden" />
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        lucide.createIcons({ root: modal });

        const close = () => modal.remove();
        document.getElementById('btn-close-settings').addEventListener('click', close);
        document.getElementById('settings-overlay').addEventListener('click', close);
        document.getElementById('btn-modal-export').addEventListener('click', () => { exportProgress(); close(); });
        document.getElementById('btn-modal-import').addEventListener('click', () => document.getElementById('file-import-hidden').click());
        document.getElementById('file-import-hidden').addEventListener('change', (e) => {
            if (e.target.files[0] && confirm('¿Sobrescribir tu progreso actual?')) {
                importProgress(e.target.files[0], () => location.reload());
            }
        });
    });
};

document.addEventListener('DOMContentLoaded', initApp);