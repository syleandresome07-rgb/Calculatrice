const THEME_STORAGE_KEY = 'theme';

function getStoredTheme() {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return stored === 'light' || stored === 'dark' ? stored : null;
    } catch (error) {
        console.error('Error accessing localStorage:', error);
        return null;
    }
}

function setStoredTheme(theme) {
    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
        console.error('Error accessing localStorage:', error);
    }
}

function applyTheme(theme) {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#f8f8f9');
    }

    const themeToggle = document.getElementById('theme-toggle');
    if (!themeToggle) return;

    const isDark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.setAttribute(
        'title',
        isDark ? 'Passer au thème clair' : 'Passer au thème sombre'
    );
    themeToggle.setAttribute(
        'aria-label',
        isDark ? 'Passer au thème clair' : 'Passer au thème sombre'
    );
}

export function initTheme() {
    const initialTheme = getStoredTheme() || 'dark';
    applyTheme(initialTheme);

    const themeToggle = document.getElementById('theme-toggle');
    if (!themeToggle) return;

    themeToggle.addEventListener('click', () => {
        const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        setStoredTheme(next);
        applyTheme(next);
    });
}
