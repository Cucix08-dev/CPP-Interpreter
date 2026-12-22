/* --- Theme toggle --- */
const themeToggle = document.getElementById('themeToggle');

function updateThemeIcon() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    themeToggle.textContent = isLight ? '🌙' : '☀';
}

updateThemeIcon();

themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('cpp-interp-theme', next);
    updateThemeIcon();
});

/* --- File input --- */
fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        setEditorContent(String(ev.target.result), file.name, 'file locale');
        terminalEl.innerHTML = '';
        termLine('$ caricato ' + file.name, 'cmd');
        termLine('File caricato. Premi "Esegui" per avviare il programma.', 'sys');
        setStatus('idle', 'pronto');
    };
    reader.onerror = () => {
        terminalEl.innerHTML = '';
        termLine('Errore nella lettura del file.', 'err');
        setStatus('error', 'errore lettura');
    };
    reader.readAsText(file);
    fileInput.value = '';
});

if (terminalEl) {
    terminalEl.addEventListener('click', () => {
        if (termInput) termInput.focus();
    });
}

editor.addEventListener('input', syncEditorHighlight);
editor.addEventListener('scroll', () => {
    if (!editorHighlight) return;
    editorHighlight.scrollTop = editor.scrollTop;
    editorHighlight.scrollLeft = editor.scrollLeft;
});

editor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        const value = editor.value;
        if (e.shiftKey) {
            const lineStart = value.lastIndexOf('\n', start - 1) + 1;
            if (value.substring(lineStart, lineStart + 4) === '    ') {
                editor.value = value.substring(0, lineStart) + value.substring(lineStart + 4);
                editor.selectionStart = editor.selectionEnd = Math.max(lineStart, start - 4);
            } else if (value.substring(lineStart, lineStart + 1) === '\t') {
                editor.value = value.substring(0, lineStart) + value.substring(lineStart + 1);
                editor.selectionStart = editor.selectionEnd = Math.max(lineStart, start - 1);
            }
        } else {
            editor.value = value.substring(0, start) + '    ' + value.substring(end);
            editor.selectionStart = editor.selectionEnd = start + 4;
        }
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCode();
    }
});

runBtn.addEventListener('click', runCode);
clearBtn.addEventListener('click', clearTerminal);

loadFromUrlParam();
