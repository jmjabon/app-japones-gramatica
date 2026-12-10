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

const initApp = async () => {
    lucide.createIcons();
    setupToggles();
    setupSettingsModal();

    try {
        const res = await fetch(`./data/levels.json?t=${Date.now()}`); if (!res.ok) throw new Error(`HTTP ${res.status} al buscar ./data/levels.json`);
        levelsCatalog = await res.json();
    } catch (err) {
        console.error(err);
        document.getElementById('app-view').innerHTML =
            `<p class="text-rose-500 font-bold mt-10 text-center">No se pudo cargar data/levels.json.<br><span class="text-xs font-mono text-slate-500">${err.message}</span></p>`;
        return;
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
                if (!res.ok) throw new Error(`HTTP ${res.status} al cargar${file}`);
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
                const s = LEVEL_STYLES[lvl.color] || LEVEL_STYLES.indigo;
                return `
                    <button class="lvl-btn py-2 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${isActive ? s.pill : 'text-slate-500 hover:text-slate-800'}" data-lvl="${lvl.id}">
                        ${lvl.label}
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
                <h3 class="font-bold text-slate-800">Nivel ${level.label} preparado</h3>
                <p class="text-sm text-slate-500">Añade bloques en <code>data/levels.json</code> para empezar a estudiar este nivel.</p>
            </div>
        `;
    } else {
        let isPreviousBlockCleared = true;

        grammarData.forEach(block => {
            const normalThemes = block.themes.filter(t => t.type !== 'checkpoint');
            const completedNormal = normalThemes.filter(t => appState.completed_themes.includes(t.theme_id)).length;
            let previousThemeCompleted = true;

            blocksHtml += `
                <section class="space-y-3">
                    <h3 class="font-extrabold text-lg text-slate-900 px-1 ${!isPreviousBlockCleared ? 'opacity-40' : ''}">${block.block_title}</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            `;

            block.themes.forEach(theme => {
                const isCompleted = appState.completed_themes.includes(theme.theme_id);
                const isBookmarked = appState.bookmarks.includes(theme.theme_id);
                const isCheckpoint = theme.type === 'checkpoint';

                let isLocked = true;
                if (!isPreviousBlockCleared) {
                    isLocked = true;
                } else if (isCheckpoint) {
                    isLocked = completedNormal < normalThemes.length;
                } else {
                    isLocked = !previousThemeCompleted;
                }

                if (isCheckpoint) {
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
                } else {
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
        <div class="space-y-6 fade-in pt-3