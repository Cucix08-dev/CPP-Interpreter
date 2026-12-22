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
const editorHighlight = document.getElementById('editorHighlight');
const editorHighlightCode = document.getElementById('editorHighlightCode');
const terminalEl = document.getElementById('terminal');
const runBtn = document.getElementById('runBtn');
const clearBtn = document.getElementById('clearBtn');
const fileInput = document.getElementById('fileInput');
const fileNameEl = document.getElementById('fileName');
const statusEl = document.getElementById('status');
const sourceMetaEl = document.getElementById('sourceMeta');
const terminalWrap = document.getElementById('terminalWrap');
const termCaret = document.getElementById('termCaret');

const TERM_PLACEHOLDER = '';

let currentFileName = 'main.cpp';
let pendingInputResolve = null;
let collectedStdin = [];
let termInputActive = false;
let termInputStart = 0;
let runSpinnerTimer = null;
let runSpinnerFrame = 0;
