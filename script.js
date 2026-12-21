const DEFAULT_CODE = `#include <iostream>
#include <vector>
#include <string>

int main() {
    std::cout << "Ciao dal C++ Interpreter!" << std::endl;

    std::vector<std::string> linguaggi = {"C++", "Web", "Terminale"};
    std::cout << "Linguaggi in esecuzione: ";
    for (size_t i = 0; i < linguaggi.size(); ++i) {
        std::cout << linguaggi[i];
        if (i + 1 < linguaggi.size()) std::cout << ", ";
    }
    std::cout << std::endl;

    int somma = 0;
    for (int i = 1; i <= 10; ++i) somma += i;
    std::cout << "Somma da 1 a 10 = " << somma << std::endl;

    return 0;
}
`;

const editor = document.getElementById('editor');
const terminalEl = document.getElementById('terminal');
const runBtn = document.getElementById('runBtn');
const clearBtn = document.getElementById('clearBtn');
const fileInput = document.getElementById('fileInput');
const fileNameEl = document.getElementById('fileName');
const statusEl = document.getElementById('status');
const sourceMetaEl = document.getElementById('sourceMeta');

let currentFileName = 'main.cpp';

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

function clearTerminal() {
    terminalEl.innerHTML = '<span class="muted">Il risultato del programma apparirà qui.</span>';
    setStatus('idle', 'pronto');
}

function setEditorContent(content, name, sourceLabel) {
    editor.value = content;
    currentFileName = name || 'main.cpp';
    fileNameEl.textContent = currentFileName;
    sourceMetaEl.textContent = 'sorgente: ' + (sourceLabel || 'locale');
}

function fileNameFromUrl(url) {
    try {
        const u = new URL(url);
        const parts = u.pathname.split('/').filter(Boolean);
        const last = parts[parts.length - 1] || 'main.cpp';
        return last;
    } catch (e) {
        return 'main.cpp';
    }
}

function normalizeSourceUrl(url) {
    if (!url) return url;
    let u = url.trim();

    const blobMatch = u.match(/^https?:\/\/github\.com\/([^\/]+)\/([^\/]+)\/blob\/(.+)$/i);
    if (blobMatch) {
        let rest = blobMatch[3];
        rest = rest.replace(/^([^\/]+)\.([^\/]+\.(?:cpp|cc|cxx|c|h|hpp|txt))$/i, '$1/$2');
        return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}/${rest}`;
    }

    const gistMatch = u.match(/^https?:\/\/gist\.github\.com\/([^\/]+)\/([a-f0-9]+)(?:#.*)?$/i);
    if (gistMatch) {
        return `https://gist.githubusercontent.com/${gistMatch[1]}/${gistMatch[2]}/raw`;
    }

    const gistBlob = u.match(/^https?:\/\/gist\.github\.com\/([^\/]+)\/([a-f0-9]+)\/raw\/(.+)$/i);
    if (gistBlob) {
        return `https://gist.githubusercontent.com/${gistBlob[1]}/${gistBlob[2]}/raw/${gistBlob[3]}`;
    }

    return u;
}

async function loadFromUrlParam() {
    const params = new URLSearchParams(window.location.search);
    let codeUrl = params.get('code') || params.get('url') || params.get('file');

    if (!codeUrl) {
        const raw = window.location.href;
        const m = raw.match(/[?&#](?:code|url|file)=(.+)$/i);
        if (m) codeUrl = decodeURIComponent(m[1]);
    }

    if (!codeUrl && window.location.hash) {
        const hash = window.location.hash.replace(/^#/, '');
        const hashParams = new URLSearchParams(hash);
        codeUrl = hashParams.get('code') || hashParams.get('url') || hashParams.get('file');
        if (!codeUrl && /^https?:\/\//i.test(hash)) {
            codeUrl = hash;
        }
    }

    if (!codeUrl) {
        setEditorContent(DEFAULT_CODE, 'main.cpp', 'locale');
        return;
    }

    codeUrl = codeUrl.trim();
    if (!/^https?:\/\//i.test(codeUrl)) {
        if (/^[\w.-]+\.[a-z]{2,}\//i.test(codeUrl)) {
            codeUrl = 'https://' + codeUrl;
        }
    }

    const normalized = normalizeSourceUrl(codeUrl);
    const name = fileNameFromUrl(normalized);

    setStatus('running', 'caricamento...');
    terminalEl.innerHTML = '';
    termLine('$ fetch ' + codeUrl, 'cmd');
    termLine('Caricamento file remoto...', 'sys');

    try {
        const res = await fetch(normalized, { cache: 'no-store' });
        if (!res.ok) {
            throw new Error('HTTP ' + res.status + ' ' + res.statusText);
        }
        const text = await res.text();
        setEditorContent(text, name, 'remoto');
        termLine('File caricato: ' + name, 'ok');
        termLine('Premi "Esegui" per avviare il programma.', 'sys');
        setStatus('idle', 'pronto');
    } catch (err) {
        if (normalized !== codeUrl) {
            try {
                termLine('Tentativo alternativo...', 'sys');
                const res2 = await fetch(codeUrl, { cache: 'no-store' });
                if (!res2.ok) throw new Error('HTTP ' + res2.status);
                const text2 = await res2.text();
                setEditorContent(text2, name, 'remoto');
                termLine('File caricato: ' + name, 'ok');
                termLine('Premi "Esegui" per avviare il programma.', 'sys');
                setStatus('idle', 'pronto');
                return;
            } catch (err2) {
            }
        }
        setEditorContent(DEFAULT_CODE, 'main.cpp', 'locale (fallback)');
        termLine('Errore nel caricamento del file remoto: ' + err.message, 'err');
        termLine("Verifica che l'URL sia pubblico (per GitHub va bene anche il link /blob/...).", 'sys');
        termLine('Caricato il file di esempio locale.', 'sys');
        setStatus('error', 'errore caricamento');
    }
}

async function runCode() {
    const code = editor.value;
    if (!code.trim()) {
        terminalEl.innerHTML = '';
        termLine('Nessun codice da eseguire.', 'err');
        setStatus('error', 'nessun codice');
        return;
    }

    runBtn.disabled = true;
    setStatus('running', 'in esecuzione...');
    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
    termLine('Compilazione ed esecuzione in corso...', 'sys');
    termLine('', '');

    try {
        const response = await fetch('https://emkc.org/api/v2/piston/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                language: 'c++',
                version: '*',
                files: [{ name: currentFileName, content: code }],
                stdin: '',
                args: [],
                compile_timeout: 10000,
                run_timeout: 5000,
                compile_memory_limit: -1,
                run_memory_limit: -1
            })
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            throw new Error('API HTTP ' + response.status + (errText ? ': ' + errText.slice(0, 200) : ''));
        }

        const result = await response.json();

        const compile = result.compile || {};
        const run = result.run || {};

        const compileOutput = (compile.stdout || '') + (compile.stderr || '');
        const runOutput = (run.stdout || '') + (run.stderr || '');

        terminalEl.innerHTML = '';
        termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');

        if (compile.code !== 0 && compileOutput.trim()) {
            termLine('', '');
            termLine('[Errore di compilazione]', 'err');
            termPrint(escapeHtml(compileOutput), 'err');
            if (!compileOutput.endsWith('\n')) termPrint('\n');
            setStatus('error', 'errore compilazione');
        } else {
            if (compileOutput.trim()) {
                termLine('', '');
                termLine('[Avvisi compilazione]', 'sys');
                termPrint(escapeHtml(compileOutput), 'sys');
                if (!compileOutput.endsWith('\n')) termPrint('\n');
            }

            termLine('', '');
            if (runOutput) {
                termPrint(escapeHtml(runOutput));
                if (!runOutput.endsWith('\n')) termPrint('\n');
            } else {
                termLine('(nessun output)', 'muted');
            }

            termLine('', '');
            if (run.code === 0) {
                termLine('[Processo terminato con codice 0]', 'ok');
                setStatus('success', 'completato');
            } else if (run.signal) {
                termLine('[Processo terminato dal segnale ' + run.signal + ']', 'err');
                setStatus('error', 'terminato (' + run.signal + ')');
            } else {
                termLine('[Processo terminato con codice ' + run.code + ']', 'err');
                setStatus('error', 'uscita ' + run.code);
            }
        }
    } catch (err) {
        terminalEl.innerHTML = '';
        termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
        termLine('', '');
        termLine('Errore durante l\'esecuzione: ' + err.message, 'err');
        termLine('Controlla la connessione internet. L\'esecuzione usa l\'API pubblica Piston (emkc.org).', 'sys');
        setStatus('error', 'errore');
    } finally {
        runBtn.disabled = false;
    }
}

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
