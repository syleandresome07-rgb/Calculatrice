import { initTheme } from './theme.js';
import { initCalculator } from './calculator.js';
import { initHistory } from './history.js';

function initOptionsMenu() {
    const optionsToggle = document.getElementById('options-toggle');
    const optionsMenu = document.getElementById('options-menu');
    if (!optionsToggle || !optionsMenu) return;

    function setMenuOpen(isOpen) {
        optionsMenu.hidden = !isOpen;
        optionsToggle.setAttribute('aria-expanded', String(isOpen));
    }

    optionsToggle.addEventListener('click', (event) => {
        event.stopPropagation();
        setMenuOpen(optionsMenu.hidden);
    });

    optionsMenu.addEventListener('click', (event) => {
        const item = event.target.closest('.options-menu-item');
        if (!item) return;

        // Placeholder hook: les convertisseurs seront implémentés plus tard par l'utilisateur
        const converterType = item.dataset.converter;
        window.dispatchEvent(
            new CustomEvent('converter-selected', {
                detail: { type: converterType }
            })
        );
        setMenuOpen(false);
    });

    // Toucher n'importe où sur la calculatrice / page referme le menu
    document.addEventListener('click', (event) => {
        if (optionsMenu.hidden) return;
        if (
            optionsMenu.contains(event.target) ||
            optionsToggle.contains(event.target)
        ) {
            return;
        }
        setMenuOpen(false);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !optionsMenu.hidden) {
            setMenuOpen(false);
        }
    });
}

initTheme();
initCalculator();
initHistory();
initOptionsMenu();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js');
    });
}
