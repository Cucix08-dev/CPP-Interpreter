function setStatus(state, text) {
    statusEl.className = 'status ' + state;
    statusEl.textContent = text;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getTermMirrorDiv() {
    let d = terminalWrap.querySelector('.term-mirror');
    if (d) return d;
    d = document.createElement('div');
    d.className = 'term-mirror';
    d.style.position = 'absolute';
    d.style.visibility = 'hidden';
    d.style.pointerEvents = 'none';
    d.style.whiteSpace = 'pre-wrap';
    d.style.wordWrap = 'break-word';
    d.style.overflow = 'hidden';
    d.style.top = '0';
    d.style.left = '0';
    terminalWrap.appendChild(d);
    return d;
}

function updateTermCaret() {
    if (!termCaret) return;
    if (!termInputActive || document.activeElement !== terminalEl) {
        termCaret.style.display = 'none';
        return;
    }

    const end = terminalEl.value.length;
    if (terminalEl.selectionStart !== end || terminalEl.selectionEnd !== end) {
        termCaret.style.display = 'none';
        return;
    }

    const cs = getComputedStyle(terminalEl);
    const mirror = getTermMirrorDiv();
    const props = ['fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','textTransform','wordSpacing','textIndent','lineHeight','paddingTop','paddingRight','paddingBottom','paddingLeft','borderLeftWidth','borderRightWidth','boxSizing','tabSize'];
    for (const p of props) mirror.style[p] = cs[p];
    const pl = parseFloat(cs.paddingLeft) || 0;
    const pr = parseFloat(cs.paddingRight) || 0;
    mirror.style.width = (terminalEl.clientWidth - pl - pr) + 'px';

    mirror.textContent = terminalEl.value.slice(0, end);
    const marker = document.createElement('span');
    marker.textContent = '\u200b';
    mirror.appendChild(marker);

    const left = marker.offsetLeft - terminalEl.scrollLeft + terminalEl.offsetLeft;
    const top = marker.offsetTop - terminalEl.scrollTop + terminalEl.offsetTop;
    const h = parseFloat(cs.lineHeight) || ((parseFloat(cs.fontSize) || 13) * 1.7);

    if (top < terminalEl.offsetTop + (parseFloat(cs.paddingTop) || 0) - 2 ||
        top > terminalEl.offsetTop + terminalEl.clientHeight - (parseFloat(cs.paddingBottom) || 0)) {
        termCaret.style.display = 'none';
        return;
    }

    termCaret.style.display = 'block';
    termCaret.style.left = left + 'px';
    termCaret.style.top = top + 'px';
    termCaret.style.height = h + 'px';
}

function termScrollToEnd() {
    terminalEl.scrollTop = terminalEl.scrollHeight;
    terminalEl.selectionStart = terminalEl.value.length;
    terminalEl.selectionEnd = terminalEl.value.length;
    requestAnimationFrame(updateTermCaret);
}

function termWrite(text) {
    if (terminalEl.value === TERM_PLACEHOLDER) terminalEl.value = '';
    terminalEl.value += String(text);
    termScrollToEnd();
}

function termPrint(text) {
    termWrite(text);
}

function termLine(text, _className) {
    termWrite(String(text) + '\n');
}

function hideTermInput() {
    termInputActive = false;
    termInputStart = terminalEl.value.length;
    terminalEl.readOnly = true;
    updateTermCaret();
}

function showTermInput(promptText) {
    const prompt = (promptText || '');
    if (prompt) termWrite(prompt);
    termInputActive = true;
    termInputStart = terminalEl.value.length;
    terminalEl.readOnly = false;
    terminalEl.focus();
    termScrollToEnd();
    updateTermCaret();
}

function waitForTerminalInput(promptText) {
    if (typeof stopRunSpinner === 'function') stopRunSpinner();
    showTermInput(promptText || '');
    setStatus('running', 'in attesa input...');
    return new Promise((resolve) => { pendingInputResolve = resolve; });
}

function clearTerminal() {
    if (typeof stopRunSpinner === 'function') stopRunSpinner();
    termInputActive = false;
    pendingInputResolve = null;
    collectedStdin = [];
    terminalEl.readOnly = true;
    terminalEl.value = '';
    if (termCaret) termCaret.style.display = 'none';
    setStatus('idle', 'pronto');
}

function clampTerminalSelection() {
    if (!termInputActive) {
        const end = terminalEl.value.length;
        if (terminalEl.selectionStart !== end || terminalEl.selectionEnd !== end) {
            terminalEl.selectionStart = terminalEl.selectionEnd = end;
        }
        return;
    }
    let start = terminalEl.selectionStart;
    let end = terminalEl.selectionEnd;
    if (start < termInputStart) start = termInputStart;
    if (end < termInputStart) end = termInputStart;
    if (start !== terminalEl.selectionStart || end !== terminalEl.selectionEnd) {
        terminalEl.selectionStart = start;
        terminalEl.selectionEnd = end;
    }
}

terminalEl.addEventListener('keydown', (e) => {
    if (!termInputActive) {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        terminalEl.selectionStart = termInputStart;
        terminalEl.selectionEnd = terminalEl.value.length;
        return;
    }

    if (e.key === 'Home') {
        e.preventDefault();
        terminalEl.selectionStart = terminalEl.selectionEnd = termInputStart;
        return;
    }

    if (e.key === 'End') {
        e.preventDefault();
        terminalEl.selectionStart = terminalEl.selectionEnd = terminalEl.value.length;
        return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault();
        return;
    }

    if (e.key === 'Enter') {
        e.preventDefault();
        const val = terminalEl.value.slice(termInputStart);
        termWrite('\n');
        const resolve = pendingInputResolve;
        pendingInputResolve = null;
        hideTermInput();
        if (resolve) resolve(val);
        return;
    }

    const start = terminalEl.selectionStart;
    const end = terminalEl.selectionEnd;
    const atInput = start >= termInputStart && end >= termInputStart;

    if (!atInput) {
        e.preventDefault();
        termScrollToEnd();
        return;
    }

    if ((e.key === 'Backspace' || e.key === 'ArrowLeft') && start <= termInputStart && end <= termInputStart) {
        e.preventDefault();
    }
});

terminalEl.addEventListener('beforeinput', (e) => {
    if (!termInputActive) {
        e.preventDefault();
        return;
    }
    const start = terminalEl.selectionStart;
    const end = terminalEl.selectionEnd;
    if (start < termInputStart || end < termInputStart) {
        e.preventDefault();
        termScrollToEnd();
    }
});

terminalEl.addEventListener('paste', (e) => {
    if (!termInputActive) { e.preventDefault(); return; }
    if (terminalEl.selectionStart < termInputStart || terminalEl.selectionEnd < termInputStart) {
        e.preventDefault();
        termScrollToEnd();
    }
    requestAnimationFrame(updateTermCaret);
});

terminalEl.addEventListener('select', () => { clampTerminalSelection(); updateTermCaret(); });
terminalEl.addEventListener('mouseup', () => { clampTerminalSelection(); updateTermCaret(); });
terminalEl.addEventListener('keyup', () => { clampTerminalSelection(); updateTermCaret(); });
terminalEl.addEventListener('click', updateTermCaret);
terminalEl.addEventListener('focus', updateTermCaret);
terminalEl.addEventListener('blur', () => { if (termCaret) termCaret.style.display = 'none'; });
terminalEl.addEventListener('scroll', updateTermCaret);
terminalEl.addEventListener('input', () => {
    if (!termInputActive) return;
    if (terminalEl.selectionStart < termInputStart) termScrollToEnd();
    updateTermCaret();
});
window.addEventListener('resize', () => { if (termInputActive) updateTermCaret(); });
