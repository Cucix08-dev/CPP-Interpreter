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
    if (!isLocalHost()) endpoints.push('https://emkc.org/api/v2/piston/execute');
    return [...new Set(endpoints)];
}

async function runWithPiston(endpoint, code, fileName, stdinText) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            language: 'c++',
            version: '*',
            files: [{ name: fileName, content: code }],
            stdin: stdinText || '',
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

async function runWithWandbox(endpoint, code, stdinText) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            code: code,
            compiler: 'gcc-head',
            options: 'warning,gnu++2b',
            'compiler-option-raw': '-std=c++20',
            stdin: stdinText || '',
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
    return { compileOutput, compileFailed, runOutput, runCode, runSignal: r.signal || null };
}

async function executeCodeRemote(code, fileName, stdinText) {
    const endpoints = getRunEndpoints();
    let lastErr = null;
    for (const endpoint of endpoints) {
        try {
            if (endpoint.indexOf('wandbox.org') !== -1) return await runWithWandbox(endpoint, code, stdinText);
            return await runWithPiston(endpoint, code, fileName, stdinText);
        } catch (err) {
            lastErr = err;
        }
    }
    throw lastErr || new Error('Nessun backend di esecuzione disponibile');
}

function runWithJSCPP(code, stdinText) {
    if (typeof JSCPP === 'undefined' || !JSCPP || typeof JSCPP.run !== 'function') {
        const e = new Error('JSCPP non disponibile');
        e.name = 'JSCPPUnavailable';
        throw e;
    }
    let output = '';
    let exitCode = 0;
    const config = {
        stdio: { write: function (s) { output += String(s); } },
        unsigned_overflow: 'warn'
    };
    try {
        const ret = JSCPP.run(code, (stdinText || ''), config);
        if (typeof ret === 'number') exitCode = ret;
        else if (ret && typeof ret.v === 'number') exitCode = ret.v;
        else exitCode = 0;
        return { compileOutput: '', compileFailed: false, runOutput: output, runCode: exitCode, runSignal: null, engine: 'local' };
    } catch (err) {
        const msg = (err && (err.message || String(err))) || 'Errore sconosciuto';
        const lower = msg.toLowerCase();
        const isInputIssue = lower.includes('cin') || lower.includes('input') || lower.includes('scanf') || lower.includes('getchar') || lower.includes('eof') || lower.includes('stream') || lower.includes('buffer') || lower.indexOf('read') !== -1;
        const isSyntax = /syntax|parse|expected|unexpected|undeclared|not declared|no matching|redefinition|invalid|cannot convert|no member|ambiguous|token/i.test(msg);
        if (isSyntax && !isInputIssue) {
            return { compileOutput: msg, compileFailed: true, runOutput: '', runCode: 1, runSignal: null, engine: 'local' };
        }
        const wrapped = new Error(msg);
        wrapped.name = isInputIssue ? 'JSCPPInputError' : 'JSCPPUnsupported';
        throw wrapped;
    }
}

function shouldFallbackToRemote(err) {
    if (!err) return true;
    if (err.name === 'JSCPPUnavailable' || err.name === 'JSCPPUnsupported' || err.name === 'JSCPPInputError') return true;
    const msg = (err.message || String(err)).toLowerCase();
    return msg.indexOf('not implemented') !== -1 || msg.indexOf('unsupported') !== -1 || msg.indexOf('does not support') !== -1;
}

function renderResult(result, fileName) {
    const compileOutput = result.compileOutput || '';
    const runOutput = result.runOutput || '';
    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + fileName + ' -o program && ./program', 'cmd');
    if (result.engine === 'local') termLine('[esecuzione locale nel browser]', 'sys');
    else if (result.engine === 'remote') termLine('[esecuzione remota]', 'sys');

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

function stripCppCode(code) {
    return (code || '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/"(?:\\.|[^"\\])*"/g, '')
        .replace(/'(?:\\.|[^'\\])*'/g, '');
}

function programNeedsInput(code) {
    return /\bcin\s*>>|\bgetline\s*\(|\bscanf\s*\(|\bgetchar\s*\(|\bfgetc\s*\(|\bgets\s*\(|\bcin\.get\s*\(|\bcin\.getline\s*\(/.test(stripCppCode(code));
}

function countExpectedInputOps(code) {
    const stripped = stripCppCode(code);
    let n = 0;
    const cinMatches = stripped.match(/\bcin\s*(?:>>\s*[^;]+)+/g) || [];
    for (const m of cinMatches) n += (m.match(/>>/g) || []).length;
    n += (stripped.match(/\bgetline\s*\(/g) || []).length;
    n += (stripped.match(/\bscanf\s*\(/g) || []).length;
    n += (stripped.match(/\bgetchar\s*\(/g) || []).length;
    n += (stripped.match(/\bfgetc\s*\(/g) || []).length;
    n += (stripped.match(/\bgets\s*\(/g) || []).length;
    n += (stripped.match(/\bcin\.get(?:line)?\s*\(/g) || []).length;
    return n;
}

function firstInputBeforeOutput(code) {
    const stripped = stripCppCode(code);
    const inputIdx = stripped.search(/\bcin\s*>>|\bgetline\s*\(|\bscanf\s*\(|\bgetchar\s*\(|\bfgetc\s*\(|\bgets\s*\(|\bcin\.get(?:line)?\s*\(/);
    const outIdx = stripped.search(/\bcout\s*<<|\bprintf\s*\(|\bputs\s*\(|\bputchar\s*\(|\bfprintf\s*\(/);
    if (inputIdx === -1) return false;
    if (outIdx === -1) return true;
    return inputIdx < outIdx;
}

function needsMoreInputError(err) {
    if (!err) return false;
    const msg = (err.message || String(err)).toLowerCase();
    return err.name === 'JSCPPInputError' || msg.indexOf('cin') !== -1 || msg.indexOf('input') !== -1 || msg.indexOf('scanf') !== -1 || msg.indexOf('getchar') !== -1 || msg.indexOf('eof') !== -1 || msg.indexOf('stream') !== -1 || msg.indexOf('reading') !== -1 || msg.indexOf('buffer') !== -1;
}

function appendStdinLine(line) { collectedStdin.push(line); }
function getCollectedStdin() { return collectedStdin.length ? (collectedStdin.join('\n') + '\n') : ''; }

async function runInteractiveLocal(code, fileName) {
    collectedStdin = [];
    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + fileName + ' -o program && ./program', 'cmd');
    termLine('[esecuzione locale nel browser]', 'sys');
    termLine('[programma interattivo: scrivi input nel terminale quando richiesto]', 'sys');
    termLine('', '');
    const expected = Math.max(1, countExpectedInputOps(code));
    let lastOutput = '';

    if (firstInputBeforeOutput(code)) {
        const first = await waitForTerminalInput('');
        hideTermInput();
        termPrint(escapeHtml(first) + '\n');
        appendStdinLine(first);
    }

    for (let attempt = 0; attempt < 200; attempt++) {
        try {
            const result = runWithJSCPP(code, getCollectedStdin());
            if (result) {
                const out = result.runOutput || '';
                if (collectedStdin.length < expected && attempt < 199) {
                    // JSCPP can return a completed run with default stdin; discard and ask for input.
                    lastOutput = '';
                    const line = await waitForTerminalInput('');
                    hideTermInput();
                    termPrint(escapeHtml(line) + '\n');
                    appendStdinLine(line);
                    continue;
                }
                let delta = out;
                if (out.startsWith(lastOutput)) delta = out.slice(lastOutput.length);
                if (delta) termPrint(escapeHtml(delta));
                lastOutput = out;
                hideTermInput();
                termLine('', '');
                const codeVal = (result.runCode === undefined || result.runCode === null) ? 0 : result.runCode;
                termLine('[Processo terminato con codice ' + codeVal + ']', codeVal === 0 ? 'ok' : 'err');
                setStatus(codeVal === 0 ? 'success' : 'error', codeVal === 0 ? 'completato' : 'uscita ' + codeVal);
                return;
            }
        } catch (err) {
            if (needsMoreInputError(err) && attempt < 199) {
                const out = (err && err.partialOutput) ? String(err.partialOutput) : '';
                let delta = out;
                if (out.startsWith(lastOutput)) delta = out.slice(lastOutput.length);
                if (delta) termPrint(escapeHtml(delta));
                lastOutput = out;
                const line = await waitForTerminalInput('');
                hideTermInput();
                termPrint(escapeHtml(line) + '\n');
                appendStdinLine(line);
                continue;
            }
            if (err && /syntax|parse|expected|unexpected|undeclared|not declared|no matching|redefinition|invalid|cannot convert|no member|ambiguous|token/i.test((err && err.message) || '')) {
                hideTermInput();
                terminalEl.innerHTML = '';
                termLine('$ g++ -std=c++20 ' + fileName + ' -o program && ./program', 'cmd');
                termLine('', '');
                termLine('[Errore di compilazione]', 'err');
                termLine((err && err.message) || String(err), 'err');
                setStatus('error', 'errore compilazione');
                return;
            }
            throw err;
        }
    }
    throw new Error('Troppi input richiesti.');
}

async function runInteractiveRemote(code, fileName) {
    collectedStdin = [];
    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + fileName + ' -o program && ./program', 'cmd');
    termLine('[esecuzione remota interattiva]', 'sys');
    termLine('[scrivi input nel terminale quando richiesto]', 'sys');
    termLine('', '');
    const expected = Math.max(1, countExpectedInputOps(code));
    let lastOutput = '';

    if (firstInputBeforeOutput(code)) {
        const first = await waitForTerminalInput('');
        hideTermInput();
        termPrint(escapeHtml(first) + '\n');
        appendStdinLine(first);
    }

    for (let attempt = 0; attempt < 60; attempt++) {
        const stdinText = getCollectedStdin();
        const result = await executeCodeRemote(code, fileName, stdinText);
        result.engine = 'remote';
        const out = (result.runOutput || '');

        if (result.compileFailed) { hideTermInput(); renderResult(result, fileName); return; }

        // Don't accept a "successful" run when required stdin wasn't provided yet.
        if (result.runCode === 0 && collectedStdin.length >= expected) {
            hideTermInput();
            let delta = out;
            if (out.startsWith(lastOutput)) delta = out.slice(lastOutput.length);
            if (delta) termPrint(escapeHtml(delta));
            termLine('', '');
            termLine('[Processo terminato con codice 0]', 'ok');
            setStatus('success', 'completato');
            return;
        }

        // Show incremental output only after we have started providing inputs, or when
        // output clearly comes after an input prompt in normal cases.
        if (collectedStdin.length >= expected) {
            let delta = out;
            if (out.startsWith(lastOutput)) delta = out.slice(lastOutput.length);
            if (delta) termPrint(escapeHtml(delta));
        }
        lastOutput = out;

        const line = await waitForTerminalInput('');
        hideTermInput();
        termPrint(escapeHtml(line) + '\n');
        appendStdinLine(line);
    }
    throw new Error('Troppi input richiesti.');
}

async function runCode() {
    const code = editor.value;
    if (!code.trim()) {
        terminalEl.innerHTML = '';
        termLine('Nessun codice da eseguire.', 'err');
        setStatus('error', 'nessun codice');
        return;
    }
    if (pendingInputResolve) {
        if (termInput) termInput.focus();
        return;
    }

    runBtn.disabled = true;
    hideTermInput();
    setStatus('running', 'in esecuzione...');
    terminalEl.innerHTML = '';
    termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
    termLine('Esecuzione in corso...', 'sys');

    const interactive = programNeedsInput(code);

    try {
        if (!interactive) {
            let result = null;
            let localError = null;
            try { result = runWithJSCPP(code, ''); } catch (err) { localError = err; }
            if (result) { renderResult(result, currentFileName); return; }
            if (localError && !shouldFallbackToRemote(localError)) throw localError;

            terminalEl.innerHTML = '';
            termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
            termLine('Interprete locale non adatto per questo codice, provo backend remoto...', 'sys');
            termLine('', '');
            const remote = await executeCodeRemote(code, currentFileName, '');
            remote.engine = 'remote';
            renderResult(remote, currentFileName);
            return;
        }

        try {
            await runInteractiveLocal(code, currentFileName);
            return;
        } catch (localErr) {
            if (!shouldFallbackToRemote(localErr) && !needsMoreInputError(localErr)) throw localErr;
            await runInteractiveRemote(code, currentFileName);
            return;
        }
    } catch (err) {
        hideTermInput();
        terminalEl.innerHTML = '';
        termLine('$ g++ -std=c++20 ' + currentFileName + ' -o program && ./program', 'cmd');
        termLine('', '');
        termLine("Errore durante l'esecuzione: " + (err && err.message ? err.message : String(err)), 'err');
        if (interactive) termLine("Quando il programma chiede input, scrivilo direttamente nel terminale.", 'sys');
        if (isLocalHost()) {
            termLine('Per codice avanzato avvia Piston su http://localhost:2000 oppure usa ?runner=URL_API_PISTON.', 'sys');
        } else {
            termLine('Per codice avanzato puoi usare ?runner=URL_API_PISTON.', 'sys');
        }
        setStatus('error', 'errore');
    } finally {
        runBtn.disabled = false;
    }
}
