(() => {
  const expressionEl = document.getElementById('expression');
  const resultEl = document.getElementById('result');
  const themeSelect = document.getElementById('themeSelect');
  const app = document.querySelector('.app');
  const memoryBadge = document.getElementById('memoryBadge');

  let expr = '';
  let memory = 0;

  const operators = new Set(['+', '-', '*', '/']);
  const displayMap = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ' };

  function loadTheme() {
    const saved = localStorage.getItem('calc-theme');
    const theme = saved && ['ocean', 'sunset', 'forest', 'candy', 'midnight', 'neon'].includes(saved) ? saved : 'ocean';
    app.setAttribute('data-theme', theme);
    themeSelect.value = theme;
  }

  function setTheme(theme) {
    app.setAttribute('data-theme', theme);
    localStorage.setItem('calc-theme', theme);
  }

  function formatExpression(raw) {
    if (!raw) return '0';
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (operators.has(ch)) {
        if (ch === '-' && (i === 0 || operators.has(raw[i - 1]))) {
          out += '−';
        } else {
          out += displayMap[ch];
        }
      } else {
        out += ch;
      }
    }
    return out;
  }

  function toPlainString(num) {
    if (Object.is(num, -0)) num = 0;
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    if (!isFinite(abs)) return String(num);
    if (abs === 0) return '0';
    const expStr = abs.toExponential();
    const parts = expStr.split('e');
    const coeff = parts[0];
    const exp = parseInt(parts[1], 10);
    const digits = coeff.replace('.', '');
    const coeffDecimals = coeff.includes('.') ? coeff.length - 1 - coeff.indexOf('.') : 0;

    if (exp >= 0) {
      const pad = exp - (digits.length - 1);
      if (pad >= 0) {
        return sign + digits + '0'.repeat(pad);
      }
      const pointIndex = exp + 1;
      const intPart = digits.slice(0, pointIndex);
      const fracPart = digits.slice(pointIndex).replace(/0+$/, '');
      return sign + intPart + (fracPart ? '.' + fracPart : '');
    } else {
      const zeros = '0'.repeat(-exp - 1);
      const frac = (zeros + digits).replace(/0+$/, '');
      return sign + '0.' + frac;
    }
  }

  function trimPlain(str, maxDecimals) {
    if (!str.includes('.')) return str;
    let [i, d] = str.split('.');
    d = d.slice(0, maxDecimals).replace(/0+$/, '');
    return d ? i + '.' + d : i;
  }

  function formatNumber(n) {
    if (!isFinite(n) || isNaN(n)) return 'خطا';
    if (Object.is(n, -0)) n = 0;

    let rounded = parseFloat(Number(n).toPrecision(12));
    if (!isFinite(rounded) || isNaN(rounded)) return 'خطا';

    let str = toPlainString(rounded);
    let digitCount = str.replace('-', '').replace('.', '').length;

    if (digitCount > 14) {
      rounded = parseFloat(Number(n).toPrecision(10));
      str = toPlainString(rounded);
      digitCount = str.replace('-', '').replace('.', '').length;
    }
    if (digitCount > 14) {
      rounded = parseFloat(Number(n).toPrecision(8));
      str = toPlainString(rounded);
    }

    str = trimPlain(str, 10);

    const parts = str.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.length > 1 && parts[1] ? parts[0] + '.' + parts[1] : parts[0];
  }

  function getCurrentNumber() {
    let i = expr.length - 1;
    while (i >= 0) {
      const ch = expr[i];
      if (operators.has(ch)) {
        if (ch === '-' && (i === 0 || operators.has(expr[i - 1]))) {
          i--;
          continue;
        }
        break;
      }
      i--;
    }
    return { start: i + 1, value: expr.slice(i + 1) };
  }

  function appendValue(val) {
    if (val === '.') {
      const { value } = getCurrentNumber();
      if (value.includes('.')) return;
      if (value === '' || value === '-') {
        expr += '0.';
        render();
        return;
      }
      expr += '.';
      render();
      return;
    }

    if (operators.has(val)) {
      if (expr === '' && val !== '-') return;
      if (expr === '-') return;
      const last = expr.slice(-1);
      if (operators.has(last)) {
        if (val === '-' && (last === '*' || last === '/' || last === '+')) {
          expr += val;
        } else {
          if (expr.length >= 2 && operators.has(expr[expr.length - 2]) && last === '-') {
            expr = expr.slice(0, -2) + val;
          } else {
            expr = expr.slice(0, -1) + val;
          }
        }
        render();
        return;
      }
      expr += val;
      render();
      return;
    }

    if (val >= '0' && val <= '9') {
      const { value } = getCurrentNumber();
      if (value === '0') {
        expr = expr.slice(0, -1) + val;
        render();
        return;
      }
      if (value === '-0') {
        expr = expr.slice(0, -1) + val;
        render();
        return;
      }
      // limit input length to keep display sane
      const digitsOnly = value.replace('-', '').replace('.', '');
      if (digitsOnly.length >= 16) return;
      expr += val;
      render();
    }
  }

  function backspace() {
    if (!expr) return;
    expr = expr.slice(0, -1);
    render();
  }

  function clearAll() {
    expr = '';
    render('0');
  }

  function safeEvaluate(raw) {
    if (!raw) return null;
    let s = raw;
    while (s.length > 0 && operators.has(s.slice(-1))) s = s.slice(0, -1);
    if (s === '' || s === '-') return null;
    if (!/^-?\d*\.?\d+(?:[+\-*/]-?\d*\.?\d+)*$/.test(s)) return null;
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if ((ch === '-' && (i === 0 || operators.has(s[i - 1]))) || (ch >= '0' && ch <= '9') || ch === '.') {
        let j = i + 1;
        while (j < s.length && ((s[j] >= '0' && s[j] <= '9') || s[j] === '.')) j++;
        const num = parseFloat(s.slice(i, j));
        if (!isFinite(num)) return null;
        tokens.push({ type: 'num', value: num });
        i = j;
      } else if (operators.has(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
      } else {
        return null;
      }
    }
    const output = [];
    const ops = [];
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
    for (const t of tokens) {
      if (t.type === 'num') output.push(t);
      else {
        while (ops.length && prec[ops[ops.length - 1].value] >= prec[t.value]) {
          output.push(ops.pop());
        }
        ops.push(t);
      }
    }
    while (ops.length) output.push(ops.pop());
    const stack = [];
    for (const t of output) {
      if (t.type === 'num') stack.push(t.value);
      else {
        if (stack.length < 2) return null;
        const b = stack.pop();
        const a = stack.pop();
        let r;
        switch (t.value) {
          case '+': r = a + b; break;
          case '-': r = a - b; break;
          case '*': r = a * b; break;
          case '/': r = b === 0 ? NaN : a / b; break;
          default: return null;
        }
        stack.push(r);
      }
    }
    if (stack.length !== 1) return null;
    return stack[0];
  }

  function computePreview() {
    const hasOp = /[+\-*/]/.test(expr.replace(/^-/, ''));
    if (!hasOp) return null;
    if (operators.has(expr.slice(-1))) return safeEvaluate(expr);
    return safeEvaluate(expr);
  }

  function applyPercent() {
    if (!expr) return;
    const { start, value } = getCurrentNumber();
    if (value === '' || value === '-' || value === '.') return;
    const num = parseFloat(value);
    if (!isFinite(num)) return;

    let opIndex = start - 1;
    if (opIndex < 0) {
      const res = num / 100;
      expr = toPlainString(parseFloat(res.toPrecision(12)));
      render();
      return;
    }
    const op = expr[opIndex];
    if (!operators.has(op)) return;
    if (op === '-' && (opIndex === 0 || operators.has(expr[opIndex - 1]))) {
      const res = (-num) / 100;
      expr = expr.slice(0, opIndex) + toPlainString(parseFloat(res.toPrecision(12)));
      render();
      return;
    }

    const leftStr = expr.slice(0, opIndex);
    const leftVal = safeEvaluate(leftStr);
    let percentValue;
    if (leftVal !== null && (op === '+' || op === '-')) {
      percentValue = leftVal * (num / 100);
    } else {
      percentValue = num / 100;
    }
    expr = expr.slice(0, start) + toPlainString(parseFloat(percentValue.toPrecision(12)));
    render();
  }

  function equals() {
    const val = safeEvaluate(expr);
    if (val === null) {
      if (expr === '') { resultEl.textContent = '0'; fitResult(); }
      return;
    }
    if (!isFinite(val) || isNaN(val)) {
      resultEl.textContent = 'خطا';
      expressionEl.textContent = formatExpression(expr);
      fitResult();
      return;
    }
    const formatted = formatNumber(val);
    expressionEl.textContent = formatExpression(expr) + ' =';
    resultEl.textContent = formatted;
    expr = toPlainString(parseFloat(Number(val).toPrecision(12)));
    fitResult();
  }

  function currentValue() {
    const val = safeEvaluate(expr);
    if (val !== null && isFinite(val)) return val;
    const { value } = getCurrentNumber();
    if (value && value !== '-' && value !== '.') {
      const n = parseFloat(value);
      if (isFinite(n)) return n;
    }
    return 0;
  }

  function updateMemoryBadge() {
    if (!memoryBadge) return;
    memoryBadge.classList.toggle('show', Math.abs(memory) > 1e-12);
  }

  function memoryClear() {
    memory = 0;
    updateMemoryBadge();
  }

  function memoryRecall() {
    const m = toPlainString(parseFloat(memory.toPrecision(12)));
    const last = expr.slice(-1);
    if (expr === '' || operators.has(last)) {
      if (m.startsWith('-') && last === '-') {
        expr = expr.slice(0, -1) + m;
      } else {
        expr += m;
      }
    } else {
      const { start } = getCurrentNumber();
      expr = expr.slice(0, start) + m;
    }
    render();
  }

  function memoryAdd(sign) {
    const v = currentValue();
    if (!isFinite(v)) return;
    memory = parseFloat((memory + sign * v).toPrecision(12));
    updateMemoryBadge();
  }

  function fitResult() {
    const el = resultEl;
    const parent = el.parentElement;
    if (!parent) return;
    const maxPx = Math.max(44, Math.min(78, window.innerWidth * 0.16));
    const minPx = 28;
    let size = maxPx;
    el.style.fontSize = size + 'px';
    const available = parent.clientWidth - 8;
    if (available <= 0) return;
    while (size > minPx && el.scrollWidth > available) {
      size -= 2;
      el.style.fontSize = size + 'px';
    }
  }

  function render(forcedResult) {
    expressionEl.textContent = formatExpression(expr);
    if (forcedResult !== undefined) {
      resultEl.textContent = forcedResult;
      updateMemoryBadge();
      fitResult();
      return;
    }
    const preview = computePreview();
    if (preview !== null && isFinite(preview) && !isNaN(preview)) {
      resultEl.textContent = formatNumber(preview);
    } else if (expr === '' || expr === '-') {
      resultEl.textContent = '0';
    } else {
      const { value } = getCurrentNumber();
      if (value && value !== '-' && value !== '.') {
        const n = parseFloat(value);
        if (isFinite(n)) resultEl.textContent = formatNumber(n);
        else resultEl.textContent = '0';
      } else {
        resultEl.textContent = '0';
      }
    }
    updateMemoryBadge();
    fitResult();
  }

  document.querySelector('.keys').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const action = btn.dataset.action;
    const value = btn.dataset.value;

    if (action === 'clear') { clearAll(); return; }
    if (action === 'back') { backspace(); return; }
    if (action === 'percent') { applyPercent(); return; }
    if (action === 'equals') { equals(); return; }
    if (action === 'mc') { memoryClear(); return; }
    if (action === 'mr') { memoryRecall(); return; }
    if (action === 'mplus') { memoryAdd(1); return; }
    if (action === 'mminus') { memoryAdd(-1); return; }
    if (value) { appendValue(value); }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9') { appendValue(e.key); return; }
    if (e.key === '.') { appendValue('.'); return; }
    if (e.key === '+') { appendValue('+'); return; }
    if (e.key === '-') { appendValue('-'); return; }
    if (e.key === '*') { appendValue('*'); return; }
    if (e.key === '/') { e.preventDefault(); appendValue('/'); return; }
    if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); equals(); return; }
    if (e.key === 'Backspace') { backspace(); return; }
    if (e.key === 'Escape' || e.key.toLowerCase() === 'c') { clearAll(); return; }
    if (e.key === '%') { applyPercent(); return; }
  });

  themeSelect.addEventListener('change', (e) => setTheme(e.target.value));
  window.addEventListener('resize', fitResult);

  loadTheme();
  render('0');
})();
