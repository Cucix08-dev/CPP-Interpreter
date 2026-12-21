function highlightCpp(code) {
    const src = code || '';
    const tokenRe = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#\s*\w+|\b\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?[fFlLuU]*\b|\b[A-Za-z_]\w*\b)/g;
    let out = '';
    let last = 0;
    const keywords = new Set(['alignas','alignof','and','and_eq','asm','auto','break','case','catch','class','compl','const','const_cast','constexpr','continue','decltype','default','delete','do','dynamic_cast','else','enum','explicit','export','extern','false','final','for','friend','goto','if','inline','mutable','namespace','new','noexcept','not','not_eq','nullptr','operator','or','or_eq','override','private','protected','public','register','reinterpret_cast','return','sizeof','static','static_assert','static_cast','struct','switch','template','this','thread_local','throw','true','try','typedef','typeid','typename','union','using','virtual','volatile','while','xor','xor_eq','co_await','co_return','co_yield']);
    const types = new Set(['void','bool','char','char8_t','char16_t','char32_t','wchar_t','short','int','long','float','double','signed','unsigned','size_t','ssize_t','string','wstring','std','vector','map','set','unordered_map','unordered_set','pair','tuple','array','unique_ptr','shared_ptr','optional','variant','istream','ostream','iostream','ifstream','ofstream','stringstream','cout','cin','cerr','endl']);
    let m;
    while ((m = tokenRe.exec(src)) !== null) {
        out += escapeHtml(src.slice(last, m.index));
        const tok = m[0];
        let cls = '';
        if (tok.startsWith('//') || tok.startsWith('/*')) cls = 'tok-comment';
        else if (tok.startsWith('"') || tok.startsWith("'")) cls = 'tok-string';
        else if (tok.startsWith('#')) cls = 'tok-preproc';
        else if (/^\d/.test(tok)) cls = 'tok-number';
        else if (keywords.has(tok)) cls = 'tok-keyword';
        else if (types.has(tok)) cls = 'tok-type';
        else {
            const next = src.slice(tokenRe.lastIndex).match(/^\s*\(/);
            if (next) cls = 'tok-func';
        }
        out += cls ? '<span class="' + cls + '">' + escapeHtml(tok) + '</span>' : escapeHtml(tok);
        last = tokenRe.lastIndex;
    }
    out += escapeHtml(src.slice(last));
    if (src.endsWith('\n')) out += ' ';
    return out;
}

function syncEditorHighlight() {
    if (!editorHighlightCode || !editor) return;
    editorHighlightCode.innerHTML = highlightCpp(editor.value);
    if (editorHighlight) {
        editorHighlight.scrollTop = editor.scrollTop;
        editorHighlight.scrollLeft = editor.scrollLeft;
    }
}

function setEditorContent(content, name, sourceLabel) {
    editor.value = content;
    currentFileName = name || 'main.cpp';
    fileNameEl.textContent = currentFileName;
    sourceMetaEl.textContent = 'sorgente: ' + (sourceLabel || 'locale');
    syncEditorHighlight();
}
