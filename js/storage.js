const STORAGE_KEY = 'kikunihongo_grammar_v2';

const DEFAULT_STATE = {
    current_level: 'n5',
    completed_themes: [],
    bookmarks: []
};

export const loadProgress = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_STATE };
        const parsed = JSON.parse(raw);
        return {
            current_level: parsed.current_level || 'n5',
            completed_themes: Array.isArray(parsed.completed_themes) ? parsed.completed_themes : [],
            bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : []
        };
    } catch {
        return { ...DEFAULT_STATE };
    }
};

export const saveProgress = (state) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
};

export const toggleBookmark = (themeId) => {
    const state = loadProgress();
    if (state.bookmarks.includes(themeId)) {
        state.bookmarks = state.bookmarks.filter(id => id !== themeId);
    } else {
        state.bookmarks.push(themeId);
    }
    saveProgress(state);
    return state.bookmarks;
};

export const exportProgress = () => {
    const state = loadProgress();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kikunihongo_gramatica_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
};

export const importProgress = (file, onSuccess) => {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!Array.isArray(parsed.completed_themes)) throw new Error('Formato inválido');
            saveProgress({
                current_level: parsed.current_level || 'n5',
                completed_themes: parsed.completed_themes,
                bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : []
            });
            if (onSuccess) onSuccess();
        } catch {
            alert('El archivo JSON no es un respaldo válido.');
        }
    };
    reader.readAsText(file);
};