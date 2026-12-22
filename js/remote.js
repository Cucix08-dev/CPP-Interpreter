function fileNameFromUrl(url) {
    try {
        const u = new URL(url);
        const parts = u.pathname.split('/').filter(Boolean);
        return parts[parts.length - 1] || 'main.cpp';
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
    if (gistMatch) return `https://gist.githubusercontent.com/${gistMatch[1]}/${gistMatch[2]}/raw`;
    const gistBlob = u.match(/^https?:\/\/gist\.github\.com\/([^\/]+)\/([a-f0-9]+)\/raw\/(.+)$/i);
    if (gistBlob) return `https://gist.githubusercontent.com/${gistBlob[1]}/${gistBlob[2]}/raw/${gistBlob[3]}`;
    return u;
}

async function loadFromUrl(url) {
    url = url.trim();
    if (!/^https?:\/\//i.test(url)) {
        if (/^[\w.-]+\.[a-z]{2,}\//i.test(url)) url = 'https://' + url;
    }
    const normalized = normalizeSourceUrl(url);
    const name = fileNameFromUrl(normalized);
    setStatus('running', 'caricamento...');
    terminalEl.innerHTML = '';
    termLine('$ fetch ' + url, 'cmd');
    termLine('Caricamento file remoto...', 'sys');
    try {
        const res = await fetch(normalized, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + res.statusText);
        const text = await res.text();
        setEditorContent(text, name, 'remoto');
        termLine('File caricato: ' + name, 'ok');
        termLine('Premi "Esegui" per avviare il programma.', 'sys');
        setStatus('idle', 'pronto');
    } catch (err) {
        if (normalized !== url) {
            try {
                termLine('Tentativo alternativo...', 'sys');
                const res2 = await fetch(url, { cache: 'no-store' });
                if (!res2.ok) throw new Error('HTTP ' + res2.status);
                const text2 = await res2.text();
                setEditorContent(text2, name, 'remoto');
                termLine('File caricato: ' + name, 'ok');
                termLine('Premi "Esegui" per avviare il programma.', 'sys');
                setStatus('idle', 'pronto');
                return;
            } catch (err2) {}
        }
        setEditorContent(DEFAULT_CODE, 'main.cpp', 'locale (fallback)');
        termLine('Errore nel caricamento del file remoto: ' + err.message, 'err');
        termLine("Verifica che l'URL sia pubblico (per GitHub va bene anche il link /blob/...).", 'sys');
        termLine('Caricato il file di esempio locale.', 'sys');
        setStatus('error', 'errore caricamento');
    }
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
        if (!codeUrl && /^https?:\/\//i.test(hash)) codeUrl = hash;
    }
    if (!codeUrl) {
        setEditorContent(DEFAULT_CODE, 'main.cpp', 'locale');
        return;
    }
    await loadFromUrl(codeUrl);
}
