const FUNCTION_NAMES = new Set(['sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'sin', 'cos', 'tan', 'log', 'ln', '√']);

const OPERATOR_PRECEDENCE = {
    '+': 1,
    '−': 1,
    '×': 2,
    '÷': 2,
    'u-': 3,
    'u+': 3,
    '^': 4
};

const RIGHT_ASSOCIATIVE = new Set(['^', 'u-', 'u+']);

export function formatExpressionForDisplay(expr) {
    if (!expr) return '';
    return expr.replace(/\d+(?:,\d+)?/g, (num) => {
        const [intPart, decPart] = num.split(',');
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
        return decPart !== undefined ? `${formattedInt},${decPart}` : formattedInt;
    });
}

function formatNumberResult(value) {
    if (!Number.isFinite(value)) return null;

    if (Math.abs(value) < 1e-12) {
        return '0';
    }

    const absVal = Math.abs(value);
    if (absVal >= 1e12 || (absVal > 0 && absVal < 1e-9)) {
        const expStr = value
            .toExponential(8)
            .replace(/\.?0+(?=e)/, '')
            .replace('.', ',')
            .replace('e+', 'e');
        return expStr;
    }

    const rounded = Number(value.toPrecision(12));
    return String(rounded).replace('.', ',');
}

function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
    if (n === 0 || n === 1) return 1;
    let acc = 1;
    for (let i = 2; i <= n; i += 1) {
        acc *= i;
    }
    return acc;
}

function normalizeInputExpression(raw) {
    return raw
        .replace(/\s+/g, '')
        .replace(/\*/g, '×')
        .replace(/\//g, '÷')
        .replace(/-/g, '−')
        .replace(/\./g, ',');
}

function tokenize(rawExpr) {
    const expr = normalizeInputExpression(rawExpr);
    const tokens = [];
    let i = 0;

    while (i < expr.length) {
        const ch = expr[i];

        // Number (supports comma decimal and scientific notation like 1,5e−5 or 2e10)
        if ((ch >= '0' && ch <= '9') || ch === ',') {
            let numStr = '';
            let hasComma = false;

            while (i < expr.length) {
                const c = expr[i];
                if (c >= '0' && c <= '9') {
                    numStr += c;
                    i += 1;
                } else if (c === ',' && !hasComma) {
                    hasComma = true;
                    numStr += '.';
                    i += 1;
                } else {
                    break;
                }
            }

            // Optional scientific exponent part attached to a number
            if (expr[i] === 'e' && i + 1 < expr.length) {
                const next = expr[i + 1];
                const afterNext = expr[i + 2];
                if (
                    (next >= '0' && next <= '9') ||
                    ((next === '+' || next === '−') && afterNext >= '0' && afterNext <= '9')
                ) {
                    numStr += 'e';
                    i += 1;
                    if (expr[i] === '−') {
                        numStr += '-';
                        i += 1;
                    } else if (expr[i] === '+') {
                        i += 1;
                    }
                    while (i < expr.length && expr[i] >= '0' && expr[i] <= '9') {
                        numStr += expr[i];
                        i += 1;
                    }
                }
            }

            const numericValue = Number(numStr);
            if (!Number.isFinite(numericValue)) {
                throw new Error('Nombre invalide');
            }
            tokens.push({ type: 'number', value: numericValue });
            continue;
        }

        // Functions (check longest names first)
        let matchedFn = null;
        for (const fn of FUNCTION_NAMES) {
            if (expr.startsWith(fn, i)) {
                matchedFn = fn;
                break;
            }
        }
        if (matchedFn) {
            tokens.push({ type: 'function', value: matchedFn });
            i += matchedFn.length;
            continue;
        }

        // Constants
        if (ch === 'π') {
            tokens.push({ type: 'number', value: Math.PI });
            i += 1;
            continue;
        }
        if (ch === 'e') {
            tokens.push({ type: 'number', value: Math.E });
            i += 1;
            continue;
        }

        // Square shorthand (x²)
        if (ch === '²') {
            tokens.push({ type: 'operator', value: '^' });
            tokens.push({ type: 'number', value: 2 });
            i += 1;
            continue;
        }

        // Postfix operators
        if (ch === '!' || ch === '%') {
            tokens.push({ type: 'postfix', value: ch });
            i += 1;
            continue;
        }

        // Parentheses
        if (ch === '(' || ch === ')') {
            tokens.push({ type: 'paren', value: ch });
            i += 1;
            continue;
        }

        // Binary / unary operators
        if (ch === '+' || ch === '−' || ch === '×' || ch === '÷' || ch === '^') {
            tokens.push({ type: 'operator', value: ch });
            i += 1;
            continue;
        }

        throw new Error(`Symbole non reconnu: ${ch}`);
    }

    return tokens;
}

function insertImplicitMultiplication(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i += 1) {
        const curr = tokens[i];
        const prev = out[out.length - 1];

        if (prev) {
            const prevEndsValue =
                prev.type === 'number' ||
                prev.type === 'postfix' ||
                (prev.type === 'paren' && prev.value === ')');
            const currStartsValue =
                curr.type === 'number' ||
                curr.type === 'function' ||
                (curr.type === 'paren' && curr.value === '(');

            if (prevEndsValue && currStartsValue) {
                out.push({ type: 'operator', value: '×' });
            }
        }
        out.push(curr);
    }
    return out;
}

function closeUnmatchedParens(tokens) {
    let balance = 0;
    for (const t of tokens) {
        if (t.type === 'paren' && t.value === '(') balance += 1;
        else if (t.type === 'paren' && t.value === ')') balance -= 1;
    }
    const result = [...tokens];
    while (balance > 0) {
        result.push({ type: 'paren', value: ')' });
        balance -= 1;
    }
    return result;
}

function toRPN(tokens) {
    const output = [];
    const stack = [];
    let prev = null;

    for (const token of tokens) {
        if (token.type === 'number') {
            output.push(token);
        } else if (token.type === 'function') {
            stack.push(token);
        } else if (token.type === 'postfix') {
            output.push(token);
        } else if (token.type === 'operator') {
            let op = token.value;
            const isUnaryContext =
                !prev ||
                prev.type === 'operator' ||
                prev.type === 'function' ||
                (prev.type === 'paren' && prev.value === '(');

            if (isUnaryContext && (op === '−' || op === '+')) {
                op = op === '−' ? 'u-' : 'u+';
            }

            while (stack.length > 0) {
                const top = stack[stack.length - 1];
                if (top.type === 'function') {
                    output.push(stack.pop());
                } else if (top.type === 'operator') {
                    const topPrec = OPERATOR_PRECEDENCE[top.value];
                    const currPrec = OPERATOR_PRECEDENCE[op];
                    if (
                        topPrec > currPrec ||
                        (topPrec === currPrec && !RIGHT_ASSOCIATIVE.has(op))
                    ) {
                        output.push(stack.pop());
                    } else {
                        break;
                    }
                } else {
                    break;
                }
            }
            stack.push({ type: 'operator', value: op });
        } else if (token.type === 'paren' && token.value === '(') {
            stack.push(token);
        } else if (token.type === 'paren' && token.value === ')') {
            while (stack.length > 0 && !(stack[stack.length - 1].type === 'paren' && stack[stack.length - 1].value === '(')) {
                output.push(stack.pop());
            }
            if (stack.length === 0) {
                throw new Error('Parenthèses invalides');
            }
            stack.pop(); // Discard '('
            if (stack.length > 0 && stack[stack.length - 1].type === 'function') {
                output.push(stack.pop());
            }
        }
        prev = token;
    }

    while (stack.length > 0) {
        const top = stack.pop();
        if (top.type === 'paren') {
            throw new Error('Parenthèses invalides');
        }
        output.push(top);
    }

    return output;
}

function applyFunction(fn, x, angleMode) {
    const inDeg = angleMode === 'DEG';
    const toRad = (v) => (inDeg ? (v * Math.PI) / 180 : v);
    const fromRad = (v) => (inDeg ? (v * 180) / Math.PI : v);

    switch (fn) {
        case 'sin': {
            const rad = toRad(x);
            const res = Math.sin(rad);
            return Math.abs(res) < 1e-12 ? 0 : res;
        }
        case 'cos': {
            const rad = toRad(x);
            const res = Math.cos(rad);
            return Math.abs(res) < 1e-12 ? 0 : res;
        }
        case 'tan': {
            const rad = toRad(x);
            if (Math.abs(Math.cos(rad)) < 1e-12) return NaN;
            const res = Math.tan(rad);
            return Math.abs(res) < 1e-12 ? 0 : res;
        }
        case 'sin⁻¹':
            if (x < -1 || x > 1) return NaN;
            return fromRad(Math.asin(x));
        case 'cos⁻¹':
            if (x < -1 || x > 1) return NaN;
            return fromRad(Math.acos(x));
        case 'tan⁻¹':
            return fromRad(Math.atan(x));
        case 'log':
            return x <= 0 ? NaN : Math.log10(x);
        case 'ln':
            return x <= 0 ? NaN : Math.log(x);
        case '√':
            return x < 0 ? NaN : Math.sqrt(x);
        default:
            throw new Error(`Fonction inconnue: ${fn}`);
    }
}

export function evaluateExpression(rawExpr, angleMode = 'DEG') {
    if (!rawExpr || !rawExpr.trim()) return null;

    const rawTokens = tokenize(rawExpr);
    if (rawTokens.length === 0) return null;

    const balanced = closeUnmatchedParens(insertImplicitMultiplication(rawTokens));
    const rpn = toRPN(balanced);
    const stack = [];

    for (const token of rpn) {
        if (token.type === 'number') {
            stack.push(token.value);
        } else if (token.type === 'postfix') {
            if (stack.length < 1) throw new Error('Expression invalide');
            const a = stack.pop();
            if (token.value === '!') {
                stack.push(factorial(a));
            } else if (token.value === '%') {
                stack.push(a / 100);
            }
        } else if (token.type === 'function') {
            if (stack.length < 1) throw new Error('Argument manquant');
            const a = stack.pop();
            stack.push(applyFunction(token.value, a, angleMode));
        } else if (token.type === 'operator') {
            if (token.value === 'u-' || token.value === 'u+') {
                if (stack.length < 1) throw new Error('Expression invalide');
                const a = stack.pop();
                stack.push(token.value === 'u-' ? -a : a);
            } else {
                if (stack.length < 2) throw new Error('Expression invalide');
                const b = stack.pop();
                const a = stack.pop();
                switch (token.value) {
                    case '+':
                        stack.push(a + b);
                        break;
                    case '−':
                        stack.push(a - b);
                        break;
                    case '×':
                        stack.push(a * b);
                        break;
                    case '÷':
                        stack.push(b === 0 ? NaN : a / b);
                        break;
                    case '^':
                        stack.push(Math.pow(a, b));
                        break;
                    default:
                        throw new Error('Opérateur inconnu');
                }
            }
        }
    }

    if (stack.length !== 1) {
        throw new Error('Expression invalide');
    }

    return formatNumberResult(stack[0]);
}

function isBinaryOperator(ch) {
    return ch === '+' || ch === '−' || ch === '×' || ch === '÷' || ch === '^';
}

export function initCalculator() {
    const calculator = document.getElementById('calculator');
    const display = document.getElementById('display');
    const livePreview = document.getElementById('live-preview');
    const angleIndicator = document.getElementById('angle-indicator');
    const angleBtn = document.getElementById('angle-btn');
    const invBtn = document.getElementById('inv-btn');
    const modeToggleBtn = document.getElementById('mode-toggle');

    const sinBtn = document.getElementById('sin-btn');
    const cosBtn = document.getElementById('cos-btn');
    const tanBtn = document.getElementById('tan-btn');
    const logBtn = document.getElementById('log-btn');
    const lnBtn = document.getElementById('ln-btn');

    let expression = '';
    let angleMode = 'DEG';
    let isInverse = false;
    let isErrorState = false;
    let justEvaluated = false;

    function updateDisplayFontSize(text) {
        const len = text.length;
        display.classList.toggle('is-small', len > 16);
        display.classList.toggle('is-medium', len > 11 && len <= 16);
    }

    function updateLivePreview() {
        if (!expression || isErrorState || justEvaluated) {
            livePreview.textContent = '';
            return;
        }
        // Only show live preview when expression contains an operator, function, constant, or postfix
        const hasOperation = /[+−×÷^!%²πe√]|sin|cos|tan|log|ln/.test(expression);
        if (!hasOperation) {
            livePreview.textContent = '';
            return;
        }
        try {
            const preview = evaluateExpression(expression, angleMode);
            if (preview !== null && preview !== formatExpressionForDisplay(expression)) {
                livePreview.textContent = formatExpressionForDisplay(preview);
            } else {
                livePreview.textContent = '';
            }
        } catch {
            livePreview.textContent = '';
        }
    }

    function renderDisplay() {
        const formatted = isErrorState ? 'Erreur' : formatExpressionForDisplay(expression);
        display.value = formatted;
        display.classList.toggle('is-error', isErrorState);
        updateDisplayFontSize(formatted);
        updateLivePreview();
        display.scrollLeft = display.scrollWidth;
    }

    function clearErrorIfNeeded() {
        if (isErrorState) {
            expression = '';
            isErrorState = false;
        }
    }

    function insertToken(token) {
        clearErrorIfNeeded();

        const startsFresh =
            justEvaluated &&
            (/^\d$/.test(token) ||
                token === ',' ||
                token === '(' ||
                token === 'π' ||
                token === 'e' ||
                token.endsWith('('));

        if (startsFresh) {
            expression = '';
        }
        justEvaluated = false;

        // Avoid double consecutive binary operators (except unary minus)
        if (isBinaryOperator(token) && token.length === 1) {
            const last = expression[expression.length - 1];
            if (!expression && token !== '−') {
                return;
            }
            if (last && isBinaryOperator(last)) {
                if (token === '−' && (last === '×' || last === '÷' || last === '^')) {
                    expression += token;
                    renderDisplay();
                    return;
                }
                expression = expression.slice(0, -1) + token;
                renderDisplay();
                return;
            }
        }

        // Prevent multiple commas in the same number segment
        if (token === ',') {
            const segments = expression.split(/[+−×÷^()!%²√]/);
            const currentSegment = segments[segments.length - 1] || '';
            if (currentSegment.includes(',')) {
                return;
            }
            if (!currentSegment) {
                expression += '0,';
                renderDisplay();
                return;
            }
        }

        expression += token;
        renderDisplay();
    }

    function handleBackspace() {
        if (isErrorState) {
            expression = '';
            isErrorState = false;
            justEvaluated = false;
            renderDisplay();
            return;
        }
        justEvaluated = false;

        const multiCharTokens = ['sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(', 'sin(', 'cos(', 'tan(', 'log(', 'ln(', '10^(', 'e^('];
        for (const t of multiCharTokens) {
            if (expression.endsWith(t)) {
                expression = expression.slice(0, -t.length);
                renderDisplay();
                return;
            }
        }

        expression = expression.slice(0, -1);
        renderDisplay();
    }

    function handleClear() {
        expression = '';
        isErrorState = false;
        justEvaluated = false;
        renderDisplay();
    }

    function handleEquals() {
        if (!expression || isErrorState) return;
        try {
            const originalExpression = expression;
            const result = evaluateExpression(originalExpression, angleMode);
            if (result === null) {
                isErrorState = true;
                justEvaluated = false;
                renderDisplay();
                return;
            }

            const formattedOriginal = formatExpressionForDisplay(originalExpression);
            const formattedResult = formatExpressionForDisplay(result);

            window.dispatchEvent(
                new CustomEvent('calculator-result', {
                    detail: {
                        rawExpression: originalExpression,
                        expression: formattedOriginal,
                        rawResult: result,
                        result: formattedResult
                    }
                })
            );

            expression = result;
            isErrorState = false;
            justEvaluated = true;
            renderDisplay();
        } catch {
            isErrorState = true;
            justEvaluated = false;
            renderDisplay();
        }
    }

    function toggleInverseMode() {
        isInverse = !isInverse;
        invBtn.classList.toggle('is-active', isInverse);
        invBtn.setAttribute('aria-pressed', String(isInverse));

        if (isInverse) {
            sinBtn.innerHTML = 'sin<sup>−1</sup>';
            cosBtn.innerHTML = 'cos<sup>−1</sup>';
            tanBtn.innerHTML = 'tan<sup>−1</sup>';
            logBtn.innerHTML = '10<sup>x</sup>';
            lnBtn.innerHTML = 'e<sup>x</sup>';
        } else {
            sinBtn.textContent = 'sin';
            cosBtn.textContent = 'cos';
            tanBtn.textContent = 'tan';
            logBtn.textContent = 'log';
            lnBtn.textContent = 'ln';
        }
    }

    function toggleAngleMode() {
        angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
        angleBtn.textContent = angleMode;
        angleIndicator.textContent = angleMode;
        updateLivePreview();
    }

    function toggleCalculatorMode() {
        const nextMode = calculator.dataset.mode === 'scientific' ? 'simple' : 'scientific';
        calculator.dataset.mode = nextMode;

        if (nextMode === 'scientific') {
            modeToggleBtn.textContent = '1+2';
            modeToggleBtn.title = 'Passer en mode simple';
            modeToggleBtn.setAttribute('aria-label', 'Passer en mode simple');
        } else {
            modeToggleBtn.textContent = 'ƒx';
            modeToggleBtn.title = 'Passer en mode scientifique';
            modeToggleBtn.setAttribute('aria-label', 'Passer en mode scientifique');
        }
    }

    function handleFunctionButton(fnKey) {
        switch (fnKey) {
            case 'sin':
                insertToken(isInverse ? 'sin⁻¹(' : 'sin(');
                break;
            case 'cos':
                insertToken(isInverse ? 'cos⁻¹(' : 'cos(');
                break;
            case 'tan':
                insertToken(isInverse ? 'tan⁻¹(' : 'tan(');
                break;
            case 'log':
                insertToken(isInverse ? '10^(' : 'log(');
                break;
            case 'ln':
                insertToken(isInverse ? 'e^(' : 'ln(');
                break;
            case 'sqrt':
                insertToken('√(');
                break;
            default:
                break;
        }
    }

    // Attach keypad click handlers
    document.querySelectorAll('#keypad .btn').forEach((button) => {
        button.addEventListener('click', () => {
            const { action, insert, fn } = button.dataset;

            if (action === 'clear') {
                handleClear();
            } else if (action === 'backspace') {
                handleBackspace();
            } else if (action === 'equals') {
                handleEquals();
            } else if (action === 'inv') {
                toggleInverseMode();
            } else if (action === 'angle') {
                toggleAngleMode();
            } else if (action === 'toggle-mode') {
                toggleCalculatorMode();
            } else if (fn) {
                handleFunctionButton(fn);
            } else if (insert !== undefined) {
                insertToken(insert);
            }
        });
    });

    // Keyboard support for desktop users
    window.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const { key } = event;

        if (key >= '0' && key <= '9') {
            event.preventDefault();
            insertToken(key);
        } else if (key === ',' || key === '.') {
            event.preventDefault();
            insertToken(',');
        } else if (key === '+') {
            event.preventDefault();
            insertToken('+');
        } else if (key === '-') {
            event.preventDefault();
            insertToken('−');
        } else if (key === '*') {
            event.preventDefault();
            insertToken('×');
        } else if (key === '/') {
            event.preventDefault();
            insertToken('÷');
        } else if (key === '^') {
            event.preventDefault();
            insertToken('^');
        } else if (key === '(' || key === ')' || key === '%' || key === '!') {
            event.preventDefault();
            insertToken(key);
        } else if (key === 'Enter' || key === '=') {
            event.preventDefault();
            handleEquals();
        } else if (key === 'Backspace') {
            event.preventDefault();
            handleBackspace();
        } else if (key === 'Delete') {
            event.preventDefault();
            handleClear();
        } else if (key === 'Escape') {
            const optionsMenu = document.getElementById('options-menu');
            if (optionsMenu && !optionsMenu.hidden) return;
            handleClear();
        }
    });

    // Restore an operation when clicked from history
    window.addEventListener('calculator-restore', (event) => {
        const { rawExpression, expression: displayExpr } = event.detail;
        expression = normalizeInputExpression(rawExpression || displayExpr || '');
        isErrorState = false;
        justEvaluated = false;
        renderDisplay();
        display.focus();
    });

    // Keep caret usable when user clicks the display directly
    display.addEventListener('input', () => {
        expression = normalizeInputExpression(display.value);
        isErrorState = false;
        justEvaluated = false;
        renderDisplay();
    });

    angleIndicator.textContent = angleMode;
    renderDisplay();
}
