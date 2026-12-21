function setStatus(state, text) {
    statusEl.className = 'status ' + state;
    statusEl.textContent = text;
}

function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function termPrint(html, className) {
    const placeholder = terminalEl.querySelector('.muted');
    if (placeholder && terminalEl.textContent.trim() === 'Il risultato del programma apparirà qui.') {
        terminalEl.innerHTML = '';
    }
    const span = document.createElement('span');
    if (className) span.className = className;
    span.innerHTML = html;
    terminalEl.appendChild(span);
    terminalEl.scrollTop = terminalEl.scrollHeight;
}

function termLine(text, className) {
    termPrint(escapeHtml(text) + '\n', className);
}

function hideTermInput() {
    if (termInputRow && termInputRow.parentNode) termInputRow.parentNode.removeChild(termInputRow);
    termInputRow = null;
    termInput = null;
}

function showTermInput(promptText) {
    hideTermInput();
    termInputRow = document.createElement('div');
    termInputRow.className = 'term-input-inline';
    const prompt = document.createElement('span');
    prompt.className = 'term-input-prompt';
    prompt.textContent = promptText || 'input>';
    termInput = document.createElement('input');
    termInput.className = 'term-input';
    termInput.type = 'text';
    termInput.spellcheck = false;
    termInput.autocomplete = 'off';
    termInput.autocapitalize = 'off';
    termInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const val = termInput ? termInput.value : '';
            if (pendingInputResolve) {
                const resolve = pendingInputResolve;
                pendingInputResolve = null;
                hideTermInput();
                resolve(val);
            }
        }
    });
    termInputRow.appendChild(prompt);
    termInputRow.appendChild(termInput);
    terminalEl.appendChild(termInputRow);
    terminalEl.scrollTop = terminalEl.scrollHeight;
    termInput.focus();
}

function waitForTerminalInput(promptText) {
    showTermInput(promptText || 'input>');
    setStatus('running', 'in attesa input...');
    return new Promise((resolve) => { pendingInputResolve = resolve; });
}

function clearTerminal() {
    hideTermInput();
    pendingInputResolve = null;
    collectedStdin = [];
    terminalEl.innerHTML = '<span class="muted">Il risultato del programma apparirà qui.</span>';
    setStatus('idle', 'pronto');
}
