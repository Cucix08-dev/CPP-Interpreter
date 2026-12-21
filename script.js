const DEFAULT_CODE = `#include <iostream>
using namespace std;

int main() {
    cout << "Ciao dal C++ Interpreter!" << endl;

    int somma = 0;
    for (int i = 1; i <= 10; i++) {
        somma += i;
    }
    cout << "Somma da 1 a 10 = " << somma << endl;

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

function isLocalHost() {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || window.location.protocol === 'file:';
}

function getRunEndpoints() {
    const params = new URLSearchParams(window.location.search);
    const custom = params.get('runner') || params.get('api');
    const endpoints = [];
    if (custom) endpoints.push(custom);
    if (isLocalHost()) {
        endpoints.push('http://localhost:2000/api/v2/execute');
        endpoints.push('http://127.0.0.1:2000/api/v2/execute');
    }
    endpoints.push('https://wandbox.org/api/compile.json');
    if (!isLocalHost()) {
        endpoints.push('https://emkc.org/api/v2/piston/execute');
    }
    return [...new Set(endpoints)];
}

async function runWithPiston(endpoint, code, fileName) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            language: 'c++',
            version: '*',
            files: [{ name: fileName, content: code }],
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
        throw new Error('HTTP ' + response.status + (errText ? ': ' + errText.slice(0, 180) : ''));
    }
    const result = await response.json();
    const compile = result.compile || {};
    const run = result.run || result.run_stage || {};
    const compileOutput = (compile.stdout || '') + (compile.stderr || '');
    const compileFailed = compile.code !== undefined && compile.code !== null && compile.code !== 0 && compileOutput.trim() !== '';
    return {
        compileOutput,
        compileFailed,
        runOutput: (run.stdout || '') + (run.stderr || ''),
        runCode: run.code,
        runSignal: run.signal
    };
}

async function runWithWandbox(endpoint, code) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            code: code,
            compiler: 'gcc-head',
            options: 'warning,gnu++2b',
            'compiler-option-raw': '-std=c++20',
            save: false
        })
    });
    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error('HTTP ' + response.status + (errText ? ': ' + errText.slice(0, 180) : ''));
    }
    const r = await response.json();
    const compileOutput = (r.compiler_error || '') + (r.compiler_output || '');
    const runOutput = (r.program_output || '') + (r.program_error || '');
    const runCode = (r.status !== undefined && r.status !== null && r.status !== '') ? Number(r.status) : 0;
    const compileFailed = !!((r.compiler_error || '').trim()) && !runOutput.trim() && runCode !== 0;
    return {
        compileOutput,
        compileFailed,
        runOutput,
        runCode,
        runSignal: r.signal || null
    };
}

async function executeCodeRemote(code, fileName) {
    const endpoints = getRunEndpoints();
    let lastErr = null;
    for (const endpoint of endpoints) {
        try {
            if (endpoint.indexOf('wandbox.org') !== -1) {
                return await runWithWandbox(endpoint, code);
            }
            return await runWithPiston(endpoint, code, fileName);
        } catch (err) {
            lastErr = err;
            continue;
        }
    }
    throw lastErr || new Error('Nessun backend di esecuzione disponibile');
}

function runWithJSCPP(code) {
    if (typeof JSCPP === 'undefined' || !JSCPP || typeof JSCPP.run !== 'function') {
        const e = new Error('JSCPP non disponibile');
        e.name = 'JSCPPUnavailable';
        throw e;
    }
    let output = '';
    let exitCode = 0;
    const config = {
        stdio: {
            write: function (s) { output += String(s); }
        },
        unsigned_overflow: 'warn'
    };
    try {
        const ret = JSCPP.run(code, '', config);
        if (typeof ret === 'number') exitCode = ret;
        else if (ret && typeof ret.v === 'number') exitCode = ret.v;
        else exitCode = 0;
        return { compileOutput: '', compileFailed: false, runOutput: output, runCode: exitCode, runSignal: null, engine: 'local' };
    } catch (err) {
        const msg = (err && (err.message || String(err))) || 'Errore sconosciuto';
        const isSyntax = /syntax|parse|expected|unexpected|undeclared|not declared|no matching|redefinition|invalid|cannot convert|no member|ambiguous|token/i.test(msg);
        if (isSyntax) {
            return { compileOutput: msg, compileFailed: true, runOutput: '', runCode: 1, runSignal: null, engine: 'local' };
        }
        const wrapped = new Error(msg);
        wrapped.name = 'JSCPPUnsupported';
        throw wrapped;
    }
}

function shouldFallbackToRemote(err) {
    if (!err) return true;
    if (err.name === 'JSCPPUnavailable' || err.name === 'JSCPPUnsupported') return true;
    const msg = (err.message || String(err)).toLowerCase();
    return msg.indexOf('not implemented') !== -1 || msg.indexOf('unsupported') !== -1 || msg.indexOf('does not support') !== -1;
}

function renderResult(result, fileName) {
    const compileOutput = result.compileOutput || '';
    const runOutput = result.runOutput || '';

    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + fileName + ' -o program && ./program', 'cmd');
    if (result.engine === 'local') {
        termLine('[esecuzione locale nel browser]', 'sys');
    } else if (result.engine === 'remote') {
        termLine('[esecuzione remota]', 'sys');
    }

    if (result.compileFailed) {
        termLine('', '');
        termLine('[Errore di compilazione]', 'err');
        termPrint(escapeHtml(compileOutput), 'err');
        if (compileOutput && !compileOutput.endsWith('\n')) termPrint('\n');
        setStatus('error', 'errore compilazione');
        return;
    }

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
    if (result.runCode === 0 || result.runCode === undefined || result.runCode === null) {
        termLine('[Processo terminato con codice 0]', 'ok');
        setStatus('success', 'completato');
    } else if (result.runSignal) {
        termLine('[Processo terminato dal segnale ' + result.runSignal + ']', 'err');
        setStatus('error', 'terminato (' + result.runSignal + ')');
    } else {
        termLine('[Processo terminato con codice ' + result.runCode + ']', 'err');
        setStatus('error', 'uscita ' + result.runCode);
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
    termLine('Esecuzione in corso...', 'sys');

    try {
        let result = null;
        let localError = null;
        try {
            result = runWithJSCPP(code);
        } catch (err) {
            localError = err;
        }

        if (result) {
            renderResult(result, currentFileName);
            return;
        }

        if (localError && !shouldFallbackToRemote(localError)) {
            throw localError;
        }

        terminalEl.innerHTML = '';
        termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
        termLine('Interprete locale non adatto per questo codice, provo backend remoto...', 'sys');
        termLine('', '');

        const remote = await executeCodeRemote(code, currentFileName);
        remote.engine = 'remote';
        renderResult(remote, currentFileName);
    } catch (err) {
        terminalEl.innerHTML = '';
        termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
        termLine('', '');
        termLine("Errore durante l'esecuzione: " + (err && err.message ? err.message : String(err)), 'err');
        if (isLocalHost()) {
            termLine("L'interprete locale non supporta questo codice e nessun backend remoto e' disponibile.", 'sys');
            termLine('Per codice avanzato avvia Piston su http://localhost:2000 oppure usa ?runner=URL_API_PISTON.', 'sys');
        } else {
            termLine("L'interprete locale non supporta questo codice e nessun backend pubblico e' raggiungibile.", 'sys');
            termLine('Per codice avanzato puoi usare ?runner=URL_API_PISTON.', 'sys');
        }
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
