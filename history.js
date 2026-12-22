const HISTORY_STORAGE_KEY = 'calculator-history';
const HISTORY_LIMIT = 40;

function readHistory() {
    try {
        const saved = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]');
        return Array.isArray(saved) ? saved : [];
    } catch (error) {
        console.error('Error reading calculator history:', error);
        return [];
    }
}

function saveHistory(history) {
    try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch (error) {
        console.error('Error saving calculator history:', error);
    }
}

export function initHistory() {
    const calculator = document.getElementById('calculator');
    const historyToggle = document.getElementById('history-toggle');
    const historyPanel = document.getElementById('history-panel');
    const historyList = document.getElementById('history-list');
    const historyBackBtn = document.getElementById('history-back');
    const clearHistoryBtn = document.getElementById('clear-history');
    const keypad = document.getElementById('keypad');

    let historyEntries = readHistory();

    function setHistoryOpen(isOpen) {
        historyPanel.hidden = !isOpen;
        keypad.hidden = isOpen;
        calculator.dataset.view = isOpen ? 'history' : 'keypad';
        historyToggle.classList.toggle('is-active', isOpen);
        historyToggle.setAttribute('aria-expanded', String(isOpen));
        historyToggle.setAttribute(
            'title',
            isOpen ? 'Revenir au clavier' : 'Historique'
        );
    }

    function renderHistory() {
        historyList.replaceChildren();

        if (historyEntries.length === 0) {
            const emptyItem = document.createElement('li');
            emptyItem.className = 'history-empty';
            emptyItem.textContent = 'Aucun calcul dans l’historique.';
            historyList.appendChild(emptyItem);
            return;
        }

        historyEntries.forEach((entry) => {
            const item = document.createElement('li');
            item.className = 'history-item';

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'history-item-btn';
            button.title = 'Remettre cette opération à l’écran';

            const exprEl = document.createElement('span');
            exprEl.className = 'history-expression';
            exprEl.textContent = entry.expression;

            const resultEl = document.createElement('span');
            resultEl.className = 'history-result';
            resultEl.textContent = entry.result;

            button.append(exprEl, resultEl);
            button.addEventListener('click', () => {
                window.dispatchEvent(
                    new CustomEvent('calculator-restore', {
                        detail: {
                            rawExpression: entry.rawExpression || entry.expression,
                            expression: entry.expression,
                            result: entry.result
                        }
                    })
                );
                setHistoryOpen(false);
            });

            item.appendChild(button);
            historyList.appendChild(item);
        });
    }

    historyToggle.addEventListener('click', () => {
        const isCurrentlyOpen = !historyPanel.hidden;
        setHistoryOpen(!isCurrentlyOpen);
    });

    historyBackBtn.addEventListener('click', () => {
        setHistoryOpen(false);
    });

    clearHistoryBtn.addEventListener('click', () => {
        historyEntries = [];
        saveHistory(historyEntries);
        renderHistory();
    });

    window.addEventListener('calculator-result', (event) => {
        const { rawExpression, expression, rawResult, result } = event.detail;
        historyEntries.unshift({
            rawExpression: rawExpression || expression,
            expression,
            rawResult: rawResult || result,
            result
        });
        historyEntries = historyEntries.slice(0, HISTORY_LIMIT);
        saveHistory(historyEntries);
        renderHistory();
    });

    renderHistory();
}
