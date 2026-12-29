/* i love studying v7 — OS apps part 1: menu bar helper, Calculator, Notepad, Paint, Clock, Timer, Calendar */
(function () {
    'use strict';
    const OS = window.OS;
    const { escHtml, pad2, notify } = OS.util;
    OS.APPS = OS.APPS || {};
    const APPS = OS.APPS;

    /* ── Shared app menu bar ── */
    OS.buildMenuBar = function (defs) {
        const bar = document.createElement('div');
        bar.className = 'app-menubar';
        let openWrap = null;
        function closeMenus() {
            bar.querySelectorAll('.app-menu.open').forEach((w) => {
                w.classList.remove('open');
                const m = w.querySelector('.os-menu');
                if (m) m.classList.add('hidden');
            });
            openWrap = null;
        }
        defs.forEach((def) => {
            const wrap = document.createElement('div');
            wrap.className = 'app-menu';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = def.label;
            const menu = document.createElement('div');
            menu.className = 'os-menu hidden';
            (def.items || []).forEach((it) => {
                if (it.sep) {
                    const sep = document.createElement('div'); sep.className = 'os-menu-sep'; menu.appendChild(sep); return;
                }
                const mi = document.createElement('button');
                mi.type = 'button';
                mi.className = 'os-menu-item';
                mi.innerHTML = (it.icon ? '<i class="' + it.icon + '"></i>' : '') + '<span>' + escHtml(it.label) + '</span>';
                mi.addEventListener('click', () => { closeMenus(); try { if (it.action) it.action(); } catch (_) {} });
                menu.appendChild(mi);
            });
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const willOpen = !wrap.classList.contains('open');
                closeMenus();
                if (willOpen) { wrap.classList.add('open'); menu.classList.remove('hidden'); openWrap = wrap; }
            });
            btn.addEventListener('mouseenter', () => {
                if (openWrap && openWrap !== wrap) {
                    closeMenus(); wrap.classList.add('open'); menu.classList.remove('hidden'); openWrap = wrap;
                }
            });
            wrap.append(btn, menu);
            bar.appendChild(wrap);
        });
        const onDocDown = (e) => { if (!bar.contains(e.target)) closeMenus(); };
        document.addEventListener('pointerdown', onDocDown);
        bar.addEventListener('mouseleave', () => { if (openWrap) closeMenus(); });
        bar._destroy = () => document.removeEventListener('pointerdown', onDocDown);
        return bar;
    };

    OS.downloadBlob = function (blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    /* ============================================================
       Calculator
       ============================================================ */
    function buildCalculator(root, api) {
        root.classList.add('app-root', 'app-calc');
        const keys = [
            ['mc', 'MC', 'k-mem'], ['mr', 'MR', 'k-mem'], ['ms', 'MS', 'k-mem'], ['m+', 'M+', 'k-mem'], ['m-', 'M-', 'k-mem'],
            ['back', '⌫', 'k-fn'], ['ce', 'CE', 'k-fn'], ['c', 'C', 'k-fn'], ['neg', '±', 'k-fn'], ['sqrt', '√', 'k-fn'],
            ['d:7', '7', ''], ['d:8', '8', ''], ['d:9', '9', ''], ['op:/', '÷', 'k-op'], ['pct', '%', 'k-fn'],
            ['d:4', '4', ''], ['d:5', '5', ''], ['d:6', '6', ''], ['op:*', '×', 'k-op'], ['inv', '1/x', 'k-fn'],
            ['d:1', '1', ''], ['d:2', '2', ''], ['d:3', '3', ''], ['op:-', '−', 'k-op'], ['eq', '=', 'k-eq'],
            ['d:0', '0', 'k-zero'], ['d:.', '.', ''], ['op:+', '+', 'k-op']
        ];
        root.innerHTML =
            '<div class="calc-top" aria-hidden="true"><span>View</span><span>Edit</span><span>Help</span></div>' +
            '<div class="calc-display"><div class="calc-expr"></div><div class="calc-value">0</div></div>' +
            '<div class="calc-keys">' + keys.map((k) =>
                '<button type="button" class="' + k[2] + '" data-k="' + k[0] + '">' + k[1] + '</button>').join('') + '</div>';
        const valueEl = root.querySelector('.calc-value');
        const exprEl = root.querySelector('.calc-expr');
        let cur = '0', prev = null, op = null, wait = false, expr = '', memory = 0;
        const OPL = { '+': '+', '-': '−', '*': '×', '/': '÷' };
        function fmt(n) {
            if (n === null || n === undefined || !isFinite(n) || isNaN(n)) return 'Error';
            if (n === 0) return '0';
            const a = Math.abs(n);
            if (a >= 1e15 || a < 1e-9) return n.toExponential(8).replace('e+', 'e');
            return String(Math.round(n * 1e12) / 1e12);
        }
        function update() {
            let text = cur;
            if (text.length > 16) text = Number(cur).toExponential(9).replace('e+', 'e');
            valueEl.textContent = text;
            valueEl.style.fontSize = text.length > 14 ? '21px' : text.length > 11 ? '24px' : '';
            exprEl.textContent = expr;
        }
        function digit(d) {
            if (cur === 'Error') { cur = '0'; wait = false; expr = ''; }
            if (wait) { cur = (d === '.') ? '0.' : d; wait = false; }
            else if (d === '.') { if (!cur.includes('.')) cur += '.'; }
            else if (cur === '0') cur = d;
            else if (cur === '-0') cur = '-' + d;
            else if (cur.replace(/[-.]/g, '').length < 15) cur += d;
            update();
        }
        function calc(a, b, o) {
            switch (o) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b === 0 ? NaN : a / b; }
            return b;
        }
        function setOp(next) {
            if (cur === 'Error') return;
            const x = parseFloat(cur);
            if (op && !wait) {
                const r = calc(prev, x, op);
                cur = fmt(r);
                if (cur === 'Error') { op = null; prev = null; wait = true; expr = ''; update(); return; }
                prev = r;
            } else prev = x;
            op = next; wait = true;
            expr = fmt(prev) + ' ' + OPL[next];
            update();
        }
        function equals() {
            if (op === null || cur === 'Error' || prev === null) return;
            const b = parseFloat(cur);
            const r = calc(prev, b, op);
            expr = fmt(prev) + ' ' + OPL[op] + ' ' + fmt(b) + ' =';
            cur = fmt(r); prev = null; op = null; wait = true;
            update();
        }
        function memValue() { const v = parseFloat(cur); return isFinite(v) ? v : null; }
        function doAct(act) {
            if (act === 'eq') return equals();
            if (act === 'c') { cur = '0'; prev = null; op = null; wait = false; expr = ''; update(); return; }
            if (act === 'ce') { cur = '0'; wait = false; update(); return; }
            if (act === 'back') {
                if (wait || cur === 'Error') return;
                cur = cur.length > 1 ? cur.slice(0, -1) : '0';
                if (cur === '-' || cur === '') cur = '0';
                update(); return;
            }
            if (act === 'mc') { memory = 0; return; }
            if (act === 'mr') { cur = fmt(memory); wait = true; expr = ''; update(); return; }
            if (act === 'ms') { const v = memValue(); if (v !== null) memory = v; return; }
            if (act === 'm+') { const v = memValue(); if (v !== null) memory += v; return; }
            if (act === 'm-') { const v = memValue(); if (v !== null) memory -= v; return; }
            if (cur === 'Error') return;
            const x = parseFloat(cur);
            if (act === 'neg') {
                cur = cur.startsWith('-') ? cur.slice(1) : (x === 0 ? '0' : '-' + cur);
                update(); return;
            }
            let r;
            if (act === 'sqrt') r = x < 0 ? NaN : Math.sqrt(x);
            else if (act === 'inv') r = x === 0 ? NaN : 1 / x;
            else if (act === 'pct') r = (op !== null && prev !== null) ? prev * x / 100 : x / 100;
            cur = fmt(r); wait = true; update();
        }
        root.querySelector('.calc-keys').addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            const k = b.dataset.k || '';
            if (k.startsWith('d:')) digit(k.slice(2));
            else if (k.startsWith('op:')) setOp(k.slice(3));
            else doAct(k);
        });
        function onKey(e) {
            if (!api.isActive()) return;
            const t = e.target;
            if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const k = e.key;
            let handled = true;
            if (/^[0-9]$/.test(k)) digit(k);
            else if (k === '.' || k === ',') digit('.');
            else if (k === '+' || k === '-' || k === '*' || k === '/') setOp(k);
            else if (k === 'x' || k === 'X') setOp('*');
            else if (k === 'Enter' || k === '=') equals();
            else if (k === 'Backspace') doAct('back');
            else if (k === 'Escape') doAct('c');
            else if (k === 'Delete') doAct('ce');
            else if (k === '%') doAct('pct');
            else handled = false;
            if (handled) e.preventDefault();
        }
        document.addEventListener('keydown', onKey);
        api.onClose(() => document.removeEventListener('keydown', onKey));
    }
    APPS.calculator = { id: 'calculator', title: 'Calculator', icon: OS.LOOK.calculator.icon, w: 340, h: 452, minW: 300, minH: 400, build: buildCalculator };

    /* ============================================================
       Notepad
       ============================================================ */
    function buildNotepad(root, api) {
        root.classList.add('app-root', 'app-notepad');
        const STORE = 'ils.os.notepad';
        const ta = document.createElement('textarea');
        ta.className = 'np-text';
        ta.spellcheck = false;
        ta.setAttribute('aria-label', 'Notepad text');
        ta.placeholder = 'Type anything here. It saves to this browser as you type.';
        try { ta.value = localStorage.getItem(STORE) || ''; } catch (_) {}
        const status = document.createElement('div');
        status.className = 'app-statusbar';
        status.innerHTML = '<span data-el="np-pos">Ln 1, Col 1</span><span data-el="np-zoom">100%</span><span class="sp" data-el="np-wrap">Windows (CRLF)</span><span>UTF-8</span>';
        const posEl = status.querySelector('[data-el="np-pos"]');
        const wrapEl = status.querySelector('[data-el="np-wrap"]');
        let wrapOn = true, saveTimer = null;
        function save() { try { localStorage.setItem(STORE, ta.value); } catch (_) {} }
        function setPos() {
            const v = ta.value.slice(0, ta.selectionStart || 0).split('\n');
            posEl.textContent = 'Ln ' + v.length + ', Col ' + (v[v.length - 1].length + 1);
        }
        ta.addEventListener('input', () => { setPos(); clearTimeout(saveTimer); saveTimer = setTimeout(save, 250); });
        ta.addEventListener('keyup', setPos);
        ta.addEventListener('click', setPos);
        const menu = OS.buildMenuBar([
            {
                label: 'File', items: [
                    { label: 'New', icon: 'fa-solid fa-file', action: () => { ta.value = ''; save(); setPos(); ta.focus(); } },
                    { label: 'Save', icon: 'fa-solid fa-floppy-disk', action: () => { save(); notify('Notepad saved', 'success'); } },
                    { label: 'Download .txt', icon: 'fa-solid fa-download', action: () => { save(); OS.downloadBlob(new Blob([ta.value], { type: 'text/plain' }), 'notepad.txt'); } },
                    { sep: true },
                    { label: 'Exit', icon: 'fa-solid fa-xmark', action: () => api.close() }
                ]
            },
            {
                label: 'Edit', items: [
                    { label: 'Select all', action: () => { ta.focus(); ta.select(); } },
                    { label: 'Time/Date', icon: 'fa-regular fa-clock', action: () => { const s = new Date().toLocaleString(); const p = ta.selectionStart || 0; ta.value = ta.value.slice(0, p) + s + ta.value.slice(p); ta.focus(); save(); setPos(); } }
                ]
            },
            {
                label: 'Format', items: [
                    { label: 'Word Wrap', action: () => { wrapOn = !wrapOn; ta.classList.toggle('nowrap', !wrapOn); wrapEl.textContent = wrapOn ? 'Windows (CRLF)' : 'No wrap'; } }
                ]
            },
            {
                label: 'View', items: [
                    { label: 'Status Bar', action: () => { status.classList.toggle('hidden'); } }
                ]
            },
            {
                label: 'Help', items: [
                    { label: 'About Notepad', icon: 'fa-solid fa-circle-info', action: () => notify('Notepad · i love studying v7', 'info') }
                ]
            }
        ]);
        root.append(menu, ta, status);
        api.onClose(() => { clearTimeout(saveTimer); save(); if (menu._destroy) menu._destroy(); });
        setTimeout(() => { try { ta.focus(); } catch (_) {} }, 60);
        setPos();
    }
    APPS.notepad = { id: 'notepad', title: 'Notepad', icon: OS.LOOK.notepad.icon, w: 620, h: 470, minW: 320, minH: 220, build: buildNotepad };

    /* ============================================================
       Paint
       ============================================================ */
    function buildPaint(root, api) {
        root.classList.add('app-root', 'app-paint');
        const PALETTE = ['#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4',
            '#ffffff', '#c3c3c3', '#b97a57', '#ffaec9', '#ffc90e', '#efe4b0', '#b5e61d', '#99d9ea', '#7092be', '#c8bfe7'];
        root.innerHTML =
            '<div class="paint-ribbon">' +
            '<div class="paint-group"><span class="paint-group-label">Tools</span>' +
            '<button class="paint-tool active" type="button" data-tool="brush" title="Brush"><i class="fa-solid fa-paintbrush"></i></button>' +
            '<button class="paint-tool" type="button" data-tool="eraser" title="Eraser"><i class="fa-solid fa-eraser"></i></button></div>' +
            '<div class="paint-group"><span class="paint-group-label">Size</span>' +
            '<select class="paint-size" title="Brush size">' + [2, 4, 6, 10, 16, 24].map((n) => '<option value="' + n + '"' + (n === 6 ? ' selected' : '') + '>' + n + ' px</option>').join('') + '</select></div>' +
            '<div class="paint-group"><span class="paint-group-label">Colors</span>' +
            '<span class="paint-current" title="Current color" style="background:#000000"></span>' +
            '<div class="paint-swatches">' + PALETTE.map((c) => '<button class="paint-swatch" type="button" data-color="' + c + '" style="background:' + c + '" title="' + c + '"></button>').join('') + '</div>' +
            '<input class="paint-color-input" type="color" value="#000000" title="Custom color"></div>' +
            '<div class="paint-group">' +
            '<button class="btn" type="button" data-paint="undo" title="Undo last stroke"><i class="fa-solid fa-rotate-left"></i> Undo</button>' +
            '<button class="btn" type="button" data-paint="clear" title="Clear canvas"><i class="fa-solid fa-broom"></i> Clear</button>' +
            '<button class="btn btn-primary" type="button" data-paint="save" title="Save as PNG"><i class="fa-solid fa-download"></i> Save</button>' +
            '</div></div>' +
            '<div class="paint-stage"><canvas width="900" height="560"></canvas></div>' +
            '<div class="paint-foot"><span class="pf-size">900 × 560 px</span><span class="pf-tool" style="margin-left:auto">Brush</span></div>';
        const canvas = root.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        const currentEl = root.querySelector('.paint-current');
        const sizeSel = root.querySelector('.paint-size');
        const colorInput = root.querySelector('.paint-color-input');
        const footTool = root.querySelector('.pf-tool');
        let tool = 'brush', color = '#000000', size = 6, drawing = false, lastPt = null;
        const undoStack = [];
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        function snapshot() {
            try { undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); if (undoStack.length > 6) undoStack.shift(); } catch (_) {}
        }
        function getPt(e) {
            const r = canvas.getBoundingClientRect();
            return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
        }
        function strokeStyle() { return tool === 'eraser' ? '#ffffff' : color; }
        function lineWidth() { return tool === 'eraser' ? Math.max(6, size * 3) : size; }
        function drawDot(p) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, lineWidth() / 2, 0, Math.PI * 2);
            ctx.fillStyle = strokeStyle();
            ctx.fill();
        }
        canvas.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
            drawing = true;
            snapshot();
            lastPt = getPt(e);
            drawDot(lastPt);
        });
        canvas.addEventListener('pointermove', (e) => {
            if (!drawing) return;
            const p = getPt(e);
            ctx.beginPath();
            ctx.moveTo(lastPt.x, lastPt.y);
            ctx.lineTo(p.x, p.y);
            ctx.strokeStyle = strokeStyle();
            ctx.lineWidth = lineWidth();
            ctx.stroke();
            lastPt = p;
        });
        const endStroke = () => { drawing = false; lastPt = null; };
        canvas.addEventListener('pointerup', endStroke);
        canvas.addEventListener('pointercancel', endStroke);
        canvas.addEventListener('pointerleave', (e) => { if (drawing && e.buttons === 0) endStroke(); });
        root.querySelectorAll('.paint-tool').forEach((b) => b.addEventListener('click', () => {
            tool = b.dataset.tool;
            root.querySelectorAll('.paint-tool').forEach((x) => x.classList.toggle('active', x === b));
            footTool.textContent = tool === 'eraser' ? 'Eraser' : 'Brush';
        }));
        root.querySelectorAll('.paint-swatch').forEach((b) => b.addEventListener('click', () => {
            color = b.dataset.color;
            currentEl.style.background = color;
            colorInput.value = color;
            if (tool === 'eraser') {
                tool = 'brush';
                root.querySelectorAll('.paint-tool').forEach((x) => x.classList.toggle('active', x.dataset.tool === 'brush'));
                footTool.textContent = 'Brush';
            }
        }));
        colorInput.addEventListener('input', () => { color = colorInput.value; currentEl.style.background = color; });
        sizeSel.addEventListener('change', () => { size = Number(sizeSel.value) || 6; });
        root.querySelector('.paint-ribbon').addEventListener('click', (e) => {
            const b = e.target.closest('[data-paint]');
            if (!b) return;
            const act = b.dataset.paint;
            if (act === 'undo') {
                if (!undoStack.length) return;
                ctx.putImageData(undoStack.pop(), 0, 0);
            } else if (act === 'clear') {
                snapshot();
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            } else if (act === 'save') {
                try { canvas.toBlob((blob) => { if (blob) OS.downloadBlob(blob, 'paint.png'); }, 'image/png'); } catch (_) {}
            }
        });
    }
    APPS.paint = { id: 'paint', title: 'Paint', icon: OS.LOOK.paint.icon, w: 830, h: 600, minW: 520, minH: 360, build: buildPaint };

    /* ============================================================
       Clock
       ============================================================ */
    function buildClock(root, api) {
        root.classList.add('app-root', 'app-clock');
        const WORLD = [
            { name: 'New York', tz: 'America/New_York' },
            { name: 'London', tz: 'Europe/London' },
            { name: 'Tokyo', tz: 'Asia/Tokyo' },
            { name: 'Sydney', tz: 'Australia/Sydney' }
        ];
        root.innerHTML =
            '<div class="clock-main">' + OS.clockSVG() + '</div>' +
            '<div class="clock-digital" data-el="ck-digital">--:--:--</div>' +
            '<div class="clock-date" data-el="ck-date"></div>' +
            '<div class="clock-zone" data-el="ck-zone"></div>' +
            '<div class="clock-world">' + WORLD.map((c) =>
                '<div class="cw" data-tz="' + c.tz + '">' + OS.clockSVG() + '<div class="cw-name">' + c.name + '</div><div class="cw-time">--:--</div></div>').join('') + '</div>';
        const main = root.querySelector('.clock-main');
        const digital = root.querySelector('[data-el="ck-digital"]');
        const dateEl = root.querySelector('[data-el="ck-date"]');
        const zoneEl = root.querySelector('[data-el="ck-zone"]');
        try { zoneEl.textContent = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time').replace(/_/g, ' '); } catch (_) { zoneEl.textContent = 'Local time'; }
        const cws = [...root.querySelectorAll('.cw')];
        function tick() {
            const now = new Date();
            OS.setClockHands(main, now.getHours(), now.getMinutes(), now.getSeconds());
            digital.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
            dateEl.textContent = now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            cws.forEach((cw) => {
                const p = OS.tzParts(now, cw.dataset.tz);
                OS.setClockHands(cw, p.h, p.m, p.s);
                cw.querySelector('.cw-time').textContent = pad2(p.h) + ':' + pad2(p.m);
            });
        }
        tick();
        const iv = setInterval(tick, 500);
        api.onClose(() => clearInterval(iv));
    }
    APPS.clock = { id: 'clock', title: 'Clock', icon: OS.LOOK.clock.icon, w: 390, h: 530, minW: 300, minH: 380, build: buildClock };

    /* ============================================================
       Timer & Stopwatch
       ============================================================ */
    function buildTimer(root, api) {
        root.classList.add('app-root', 'app-timer');
        root.innerHTML =
            '<div class="app-tabs">' +
            '<button class="app-tab active" type="button" data-tm-tab="timer">Timer</button>' +
            '<button class="app-tab" type="button" data-tm-tab="stopwatch">Stopwatch</button>' +
            '</div>' +
            '<div class="app-pane" data-tm-pane="timer"><div class="timer-body">' +
            '<div class="timer-display" data-el="t-disp">00:00:00</div>' +
            '<div class="timer-hint" data-el="t-hint">Set a time, then press Start.</div>' +
            '<div class="timer-row"><label>H <input type="number" min="0" max="99" value="0" data-el="t-h"></label>' +
            '<label>M <input type="number" min="0" max="59" value="5" data-el="t-m"></label>' +
            '<label>S <input type="number" min="0" max="59" value="0" data-el="t-s"></label>' +
            '<button class="btn" type="button" data-tm-act="t-set">Set</button></div>' +
            '<div class="timer-row timer-presets">' +
            '<button class="btn" type="button" data-preset="60">+1 min</button>' +
            '<button class="btn" type="button" data-preset="300">+5 min</button>' +
            '<button class="btn" type="button" data-preset="600">+10 min</button>' +
            '<button class="btn" type="button" data-preset="1500">+25 min</button></div>' +
            '<div class="timer-row"><button class="btn btn-primary" type="button" data-tm-act="t-toggle">Start</button>' +
            '<button class="btn" type="button" data-tm-act="t-reset">Reset</button></div>' +
            '</div></div>' +
            '<div class="app-pane hidden" data-tm-pane="stopwatch"><div class="timer-body">' +
            '<div class="timer-display" data-el="s-disp">00:00:00.00</div>' +
            '<div class="timer-hint" data-el="s-hint">Press Start to begin.</div>' +
            '<div class="timer-row"><button class="btn btn-primary" type="button" data-tm-act="s-toggle">Start</button>' +
            '<button class="btn" type="button" data-tm-act="s-lap">Lap</button>' +
            '<button class="btn" type="button" data-tm-act="s-reset">Reset</button></div>' +
            '<div class="timer-laps" data-el="s-laps"><div class="timer-laps-empty">No laps yet.</div></div>' +
            '</div></div>';
        const $ = (sel) => root.querySelector(sel);
        const tDisp = $('[data-el="t-disp"]'), tHint = $('[data-el="t-hint"]');
        const sDisp = $('[data-el="s-disp"]'), sHint = $('[data-el="s-hint"]'), sLaps = $('[data-el="s-laps"]');
        const tH = $('[data-el="t-h"]'), tM = $('[data-el="t-m"]'), tS = $('[data-el="t-s"]');
        const tToggle = $('[data-tm-act="t-toggle"]'), sToggle = $('[data-tm-act="s-toggle"]');
        function renderLaps() {
            const laps = OS.Timers.stopwatch.laps;
            if (!laps.length) { sLaps.innerHTML = '<div class="timer-laps-empty">No laps yet.</div>'; return; }
            let html = '';
            for (let i = laps.length - 1; i >= 0; i--) {
                const prev = i > 0 ? laps[i - 1] : 0;
                html += '<div class="timer-lap"><span>Lap ' + (i + 1) + '</span><span>' + OS.Timers.fmtSw(laps[i] - prev, true) + '</span><span>' + OS.Timers.fmtSw(laps[i], true) + '</span></div>';
            }
            sLaps.innerHTML = html;
        }
        function update() {
            const T = OS.Timers;
            const t = T.timer;
            const rem = T.timerRemaining();
            tDisp.textContent = T.fmtTimer(rem);
            tDisp.classList.toggle('done', t.done);
            tHint.classList.toggle('done', t.done);
            tHint.textContent = t.done ? "Time's up! Press Reset or set a new time." : t.running ? 'Counting down…' : (rem > 0 ? 'Paused — press Start to continue.' : 'Set a time, then press Start.');
            tToggle.textContent = t.running ? 'Pause' : 'Start';
            const s = T.stopwatch;
            sDisp.textContent = T.fmtSw(T.swElapsed(), true);
            sHint.textContent = s.running ? 'Running…' : (T.swElapsed() > 0 ? 'Paused — press Start to continue.' : 'Press Start to begin.');
            sToggle.textContent = s.running ? 'Stop' : 'Start';
            renderLaps();
        }
        root.querySelector('.app-tabs').addEventListener('click', (e) => {
            const b = e.target.closest('[data-tm-tab]');
            if (!b) return;
            const name = b.dataset.tmTab;
            root.querySelectorAll('[data-tm-tab]').forEach((x) => x.classList.toggle('active', x === b));
            root.querySelectorAll('[data-tm-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.tmPane !== name));
        });
        root.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tm-act],[data-preset]');
            if (!b) return;
            const T = OS.Timers;
            if (b.dataset.preset) { T.addTime(Number(b.dataset.preset) * 1000); return; }
            const act = b.dataset.tmAct;
            if (act === 't-set') {
                const h = Math.max(0, Math.min(99, Number(tH.value) || 0));
                const m = Math.max(0, Math.min(59, Number(tM.value) || 0));
                const s = Math.max(0, Math.min(59, Number(tS.value) || 0));
                const ms = (h * 3600 + m * 60 + s) * 1000;
                if (ms <= 0) { tHint.textContent = 'Enter a time above zero.'; return; }
                T.setTimer(ms);
            } else if (act === 't-toggle') {
                const t = T.timer;
                if (t.running) T.pauseTimer();
                else if (T.timerRemaining() <= 0) { tHint.textContent = 'Set a time first.'; }
                else T.startTimer();
            } else if (act === 't-reset') T.resetTimer();
            else if (act === 's-toggle') { if (T.stopwatch.running) T.stopSw(); else T.startSw(); }
            else if (act === 's-lap') { if (T.swElapsed() > 0) T.lap(); }
            else if (act === 's-reset') T.resetSw();
        });
        const un = OS.Timers.onChange(update);
        api.onClose(un);
    }
    APPS.timer = { id: 'timer', title: 'Timer & Stopwatch', icon: OS.LOOK.timer.icon, w: 400, h: 470, minW: 320, minH: 390, build: buildTimer };

    /* ============================================================
       Calendar
       ============================================================ */
    function buildCalendar(root, api) {
        root.classList.add('app-root', 'app-cal');
        root.innerHTML =
            '<div class="cal-head">' +
            '<button class="cal-nav" type="button" data-cal="prev" aria-label="Previous month"><i class="fa-solid fa-chevron-left"></i></button>' +
            '<div class="cal-title"></div>' +
            '<button class="cal-nav" type="button" data-cal="next" aria-label="Next month"><i class="fa-solid fa-chevron-right"></i></button>' +
            '<button class="cal-today-btn" type="button" data-cal="today">Today</button>' +
            '</div><div class="cal-grid"></div><div class="cal-foot"></div>';
        const title = root.querySelector('.cal-title');
        const grid = root.querySelector('.cal-grid');
        const foot = root.querySelector('.cal-foot');
        const today = new Date(); today.setHours(0, 0, 0, 0);
        let view = new Date(today.getFullYear(), today.getMonth(), 1);
        let selected = new Date(today);
        const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
        const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
        function render() {
            title.textContent = view.toLocaleDateString([], { month: 'long', year: 'numeric' });
            const first = new Date(view.getFullYear(), view.getMonth(), 1);
            const start = new Date(first);
            start.setDate(1 - first.getDay());
            let html = DOW.map((d) => '<div class="cal-dow">' + d + '</div>').join('');
            for (let i = 0; i < 42; i++) {
                const d = new Date(start);
                d.setDate(start.getDate() + i);
                const cls = ['cal-cell'];
                if (d.getMonth() !== view.getMonth()) cls.push('other');
                if (sameDay(d, today)) cls.push('today');
                if (sameDay(d, selected)) cls.push('selected');
                html += '<button class="' + cls.join(' ') + '" type="button" data-date="' + d.getTime() + '">' + d.getDate() + '</button>';
            }
            grid.innerHTML = html;
            foot.textContent = selected.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        }
        root.querySelector('.cal-head').addEventListener('click', (e) => {
            const b = e.target.closest('[data-cal]');
            if (!b) return;
            if (b.dataset.cal === 'prev') view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
            else if (b.dataset.cal === 'next') view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
            else { selected = new Date(today); view = new Date(today.getFullYear(), today.getMonth(), 1); }
            render();
        });
        grid.addEventListener('click', (e) => {
            const b = e.target.closest('[data-date]');
            if (!b) return;
            selected = new Date(Number(b.dataset.date));
            view = new Date(selected.getFullYear(), selected.getMonth(), 1);
            render();
        });
        render();
    }
    APPS.calendar = { id: 'calendar', title: 'Calendar', icon: OS.LOOK.calendar.icon, w: 390, h: 440, minW: 320, minH: 380, build: buildCalendar };
})();
