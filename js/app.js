/* --- Theme toggle --- */
const themeToggle = document.getElementById('themeToggle');

const sunIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
const moonIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';

function updateThemeIcon() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    themeToggle.innerHTML = isLight ? sunIcon : moonIcon;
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
        terminalEl.value = '';
        setStatus('idle', 'pronto');
    };
    reader.onerror = () => {
        terminalEl.value = '';
        termLine('Errore nella lettura del file.', 'err');
        setStatus('error', 'errore lettura');
    };
    reader.readAsText(file);
    fileInput.value = '';
});

/* --- Load menu (URL / file) --- */
const loadBtn = document.getElementById('loadBtn');
const loadMenu = document.getElementById('loadMenu');
const loadUrlOpt = document.getElementById('loadUrlOpt');
const loadFileOpt = document.getElementById('loadFileOpt');

function openLoadMenu() {
    loadMenu.hidden = false;
    loadBtn.setAttribute('aria-expanded', 'true');
}
function closeLoadMenu() {
    loadMenu.hidden = true;
    loadBtn.setAttribute('aria-expanded', 'false');
}
loadBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (loadMenu.hidden) openLoadMenu();
    else closeLoadMenu();
});
document.addEventListener('click', (e) => {
    if (!loadMenu.hidden && !loadMenu.contains(e.target)) closeLoadMenu();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLoadMenu();
});
loadFileOpt.addEventListener('click', () => {
    closeLoadMenu();
    fileInput.click();
});

/* --- URL modal --- */
const urlModal = document.getElementById('urlModal');
const urlInput = document.getElementById('urlInput');
const urlOk = document.getElementById('urlOk');
const urlCancel = document.getElementById('urlCancel');

function openUrlModal() {
    closeLoadMenu();
    urlModal.hidden = false;
    urlInput.value = '';
    setTimeout(() => urlInput.focus(), 0);
}
function closeUrlModal() {
    urlModal.hidden = true;
}
async function submitUrl() {
    const url = urlInput.value.trim();
    if (!url) {
        urlInput.focus();
        return;
    }
    closeUrlModal();
    await loadFromUrl(url);
}
loadUrlOpt.addEventListener('click', openUrlModal);
urlCancel.addEventListener('click', closeUrlModal);
urlOk.addEventListener('click', submitUrl);
urlModal.addEventListener('click', (e) => {
    if (e.target === urlModal) closeUrlModal();
});
urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        submitUrl();
    } else if (e.key === 'Escape') {
        closeUrlModal();
    }
});

if (terminalEl) {
    terminalEl.addEventListener('click', () => {
        if (termInputActive) terminalEl.focus();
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
