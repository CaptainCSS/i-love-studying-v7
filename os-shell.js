/* i love studying v7 — desktop shell: icons, widgets, taskbar, start menu, power, context menu */
(function () {
    'use strict';
    const OS = window.OS;
    const { $id, escHtml, pad2, notify } = OS.util;
    const WM = OS.WM;
    const desktop = $id('osDesktop');
    const iconsEl = $id('osIcons');
    const widgetsEl = $id('osWidgets');
    let taskAppsEl = null, taskbarEl = null, startBtn = null;
    let startMenuEl = null, startMode = 'default', powerMenuEl = null;
    let contextMenuEl = null, powerEl = null, peekIds = null;
    let wgWeather = null, wgClock = null, wgDate = null, wgDigital = null, wgTimer = null, wgCpu = null, wgMem = null;

    const ORB_SVG =
        '<svg class="orb" viewBox="0 0 44 44" aria-hidden="true">' +
        '<defs><radialGradient id="orbg" cx="36%" cy="24%" r="82%"><stop offset="0" stop-color="#a9e2ff"/><stop offset=".42" stop-color="#2f88dc"/><stop offset="1" stop-color="#0a3b80"/></radialGradient></defs>' +
        '<circle cx="22" cy="22" r="20.4" fill="url(#orbg)" stroke="#082a56" stroke-width="1.4"/>' +
        '<circle cx="22" cy="22" r="18.2" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4"/>' +
        '<path d="M11 15.6 L20.6 13.4 L20.6 21.1 L11 21.1 Z" fill="#f65d1f"/>' +
        '<path d="M22 13.1 L32.6 11.2 L32.6 20.7 L22 21 Z" fill="#7fba3a"/>' +
        '<path d="M11 22.6 L20.6 22.6 L20.6 30.3 L11 28.5 Z" fill="#2f8de0"/>' +
        '<path d="M22 22.7 L32.6 22.4 L32.6 31.6 L22 29.5 Z" fill="#f7c51e"/>' +
        '<ellipse cx="22" cy="8.8" rx="13.5" ry="4.6" fill="rgba(255,255,255,.30)"/>' +
        '</svg>';

    /* ============================================================
       Desktop icons
       ============================================================ */
    const DESKTOP_ICONS = [
        { key: 'files', label: 'Files', type: 'tab', tab: 'files' },
        { key: 'games', label: 'Games', type: 'tab', tab: 'games' },
        { key: 'proxy', label: 'Proxy', type: 'tab', tab: 'proxy' },
        { key: 'dashboard', label: 'Dashboard', type: 'tab', tab: 'dashboard' },
        { key: 'calculator', label: 'Calculator', type: 'app' },
        { key: 'notepad', label: 'Notepad', type: 'app' },
        { key: 'paint', label: 'Paint', type: 'app' },
        { key: 'clock', label: 'Clock', type: 'app' },
        { key: 'timer', label: 'Timer', type: 'app' },
        { key: 'calendar', label: 'Calendar', type: 'app' },
        { key: 'minesweeper', label: 'Minesweeper', type: 'app' },
        { key: 'taskmgr', label: 'Task Manager', type: 'app' },
        { key: 'cmd', label: 'Command Prompt', type: 'app' },
        { key: 'weather', label: 'Weather', type: 'app' },
        { key: 'recycle', label: 'Recycle Bin', type: 'app' },
        { key: 'wikipedia', label: 'Wikipedia', type: 'proxy', url: 'https://en.wikipedia.org/' },
        { key: 'google', label: 'Google', type: 'proxy', url: 'https://www.google.com/' },
        { key: 'youtube', label: 'YouTube', type: 'proxy', url: 'https://www.youtube.com/' },
        { key: 'reddit', label: 'Reddit', type: 'proxy', url: 'https://www.reddit.com/' }
    ];
    function iconStyle(lk) {
        return '--ic1:' + lk.ic1 + ';--ic2:' + lk.ic2 + (lk.fg ? ';color:' + lk.fg : '');
    }
    function buildDesktopIcons() {
        iconsEl.innerHTML = DESKTOP_ICONS.map((d) => {
            const lk = OS.LOOK[d.key];
            return '<button class="os-icon" type="button" data-icon="' + d.key + '" title="Open ' + escHtml(d.label) + '">' +
                '<span class="os-icon-art" style="' + iconStyle(lk) + '"><i class="' + lk.icon + '" aria-hidden="true"></i></span>' +
                '<span class="os-icon-label">' + escHtml(d.label) + '</span></button>';
        }).join('');
        iconsEl.addEventListener('click', (e) => {
            const b = e.target.closest('.os-icon');
            if (!b) return;
            iconsEl.querySelectorAll('.os-icon.sel').forEach((x) => x.classList.remove('sel'));
            b.classList.add('sel');
            const def = DESKTOP_ICONS.find((d) => d.key === b.dataset.icon);
            if (def) runTarget(def);
        });
    }
    function runTarget(def) {
        if (def.type === 'tab') WM.openIE(def.tab);
        else if (def.type === 'app') WM.open(def.key);
        else if (def.type === 'proxy') proxyGo(def.url);
    }
    function proxyGo(url) {
        WM.openIE('proxy');
        try {
            if (typeof loadProxy === 'function' && typeof proxySelect !== 'undefined' && proxySelect) {
                loadProxy(url, proxySelect.selectedIndex || 0);
            }
        } catch (err) { console.warn('Proxy shortcut failed', err); }
    }

    /* ============================================================
       Widgets
       ============================================================ */
    function buildWidgets() {
        widgetsEl.innerHTML =
            '<div class="wg wg-weather wg-click" data-widget="weather" title="Open weather"></div>' +
            '<div class="wg wg-clock wg-click" data-widget="clock" title="Open clock">' + OS.clockSVG() + '</div>' +
            '<div class="wg wg-date wg-click" data-widget="calendar" title="Open calendar"><div class="wd-dow"></div><div class="wd-day"></div><div class="wd-mon"></div></div>' +
            '<div class="wg wg-digital wg-click" data-widget="clock" title="Open clock"><div class="t">--:--</div><div class="d"></div></div>' +
            '<div class="wg wg-timer wg-click" data-widget="timer" title="Open timer"><span class="wt-ico"><i class="fa-solid fa-stopwatch"></i></span><div><div class="wt-time">00:00:00</div><div class="wt-label">Timer &amp; Stopwatch</div></div></div>' +
            '<div class="wg wg-gauges">' +
            '<div class="wg-gauge" data-gauge="cpu">' + OS.gaugeSVG('CPU', '#e8563a') + '</div>' +
            '<div class="wg-gauge" data-gauge="mem">' + OS.gaugeSVG('RAM', '#f08a2e') + '</div>' +
            '</div>' +
            '<div class="wg wg-graph"><div class="g-head"><span>CPU</span><span data-el="g-cpu">0%</span></div><canvas></canvas></div>';
        wgWeather = widgetsEl.querySelector('.wg-weather');
        wgClock = widgetsEl.querySelector('.wg-clock');
        wgDate = widgetsEl.querySelector('.wg-date');
        wgDigital = widgetsEl.querySelector('.wg-digital');
        wgTimer = widgetsEl.querySelector('.wg-timer');
        wgCpu = widgetsEl.querySelector('[data-gauge="cpu"]');
        wgMem = widgetsEl.querySelector('[data-gauge="mem"]');
        widgetsEl.addEventListener('click', (e) => {
            const w = e.target.closest('[data-widget]');
            if (!w) return;
            const id = w.dataset.widget;
            if (id === 'weather' || id === 'clock' || id === 'timer' || id === 'calendar') WM.open(id);
        });
    }
    function renderWeatherWidget(W) {
        if (!wgWeather) return;
        if (W.data) {
            const cur = W.data.current, daily = W.data.daily;
            const info = OS.weatherInfo(cur.weather_code);
            wgWeather.innerHTML =
                '<div><div class="w-temp">' + Math.round(cur.temperature_2m) + '°<small>F</small></div>' +
                '<div class="w-cond">' + escHtml(info.label) + '</div>' +
                '<div class="w-hilo">H:' + Math.round(daily.temperature_2m_max[0]) + '° L:' + Math.round(daily.temperature_2m_min[0]) + '°</div>' +
                '<div class="w-city">' + escHtml(W.loc.name) + '</div></div>' +
                '<div class="w-ico ' + info.cls + '"><i class="' + info.icon + '"></i></div>';
        } else {
            wgWeather.innerHTML =
                '<div><div class="w-temp">--°<small>F</small></div>' +
                '<div class="w-cond">' + (W.error ? 'Offline' : 'Loading…') + '</div>' +
                '<div class="w-hilo">' + (W.error ? 'Click to open weather' : '') + '</div>' +
                '<div class="w-city">' + escHtml(W.loc.name) + '</div></div>' +
                '<div class="w-ico"><i class="fa-solid fa-cloud-sun"></i></div>';
        }
    }
    function updateTimerWidget() {
        if (!wgTimer) return;
        const T = OS.Timers, t = T.timer, s = T.stopwatch;
        let time = '00:00:00', label = 'Timer & Stopwatch';
        if (t.running || t.remaining > 0 || t.done) {
            time = T.fmtTimer(T.timerRemaining());
            label = t.done ? 'Timer done!' : t.running ? 'Timer' : 'Timer paused';
        } else if (s.running || s.elapsed > 0) {
            time = T.fmtSw(T.swElapsed(), false);
            label = s.running ? 'Stopwatch' : 'Stopwatch paused';
        }
        const timeEl = wgTimer.querySelector('.wt-time'), labEl = wgTimer.querySelector('.wt-label');
        if (timeEl) timeEl.textContent = time;
        if (labEl) labEl.textContent = label;
    }
    function setGauge(el, pct) {
        if (!el) return;
        const p = Math.max(0, Math.min(100, pct));
        const arc = el.querySelector('.g-arc'), val = el.querySelector('.g-val');
        if (arc) arc.setAttribute('stroke-dasharray', ((p / 100) * OS.GAUGE_C).toFixed(1) + ' ' + OS.GAUGE_C.toFixed(1));
        if (val) val.textContent = Math.round(p) + '%';
    }
    function updateSystemWidgets() {
        setGauge(wgCpu, OS.sys.cpu);
        setGauge(wgMem, OS.sys.mem);
        const gc = widgetsEl.querySelector('[data-el="g-cpu"]');
        if (gc) gc.textContent = Math.round(OS.sys.cpu) + '%';
        const cv = widgetsEl.querySelector('.wg-graph canvas');
        if (cv) OS.drawSparkline(cv, OS.sys.cpuHist);
    }
    function updateClocks() {
        const now = new Date();
        const tTime = $id('trayTime'), tDate = $id('trayDate');
        if (tTime) tTime.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        if (tDate) tDate.textContent = now.toLocaleDateString('en-US');
        if (wgClock) OS.setClockHands(wgClock, now.getHours(), now.getMinutes(), now.getSeconds());
        if (wgDate) {
            wgDate.querySelector('.wd-dow').textContent = now.toLocaleDateString([], { weekday: 'long' });
            wgDate.querySelector('.wd-day').textContent = String(now.getDate());
            wgDate.querySelector('.wd-mon').textContent = now.toLocaleDateString([], { month: 'long', year: 'numeric' });
        }
        if (wgDigital) {
            wgDigital.querySelector('.t').textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
            wgDigital.querySelector('.d').textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
        }
    }

    /* ============================================================
       Taskbar
       ============================================================ */
    function buildTaskbar() {
        taskbarEl = document.createElement('div');
        taskbarEl.className = 'os-taskbar';
        taskbarEl.id = 'osTaskbar';
        taskbarEl.innerHTML =
            '<button class="os-start" id="osStartBtn" type="button" title="Start" aria-label="Start" aria-haspopup="true" aria-expanded="false">' + ORB_SVG + '</button>' +
            '<div class="os-task-apps" id="osTaskApps"></div>' +
            '<div class="os-tray">' +
            '<button class="os-tray-btn" type="button" title="Show hidden icons" aria-label="Show hidden icons"><i class="fa-solid fa-chevron-up"></i></button>' +
            '<button class="os-tray-btn" type="button" title="Network: connected" aria-label="Network" data-tray="network"><i class="fa-solid fa-wifi"></i></button>' +
            '<button class="os-tray-btn" type="button" title="Volume" aria-label="Volume" data-tray="volume"><i class="fa-solid fa-volume-high"></i></button>' +
            '<button class="os-tray-clock" id="osTrayClock" type="button" title="Open calendar"><span id="trayTime">--:--</span><span id="trayDate">--/--/----</span></button>' +
            '<button class="os-showdesk" id="osShowDesk" type="button" title="Show desktop" aria-label="Show desktop"></button>' +
            '</div>';
        desktop.appendChild(taskbarEl);
        taskAppsEl = $id('osTaskApps');
        startBtn = $id('osStartBtn');
        startBtn.addEventListener('click', () => toggleStart());
        taskAppsEl.addEventListener('click', (e) => {
            const b = e.target.closest('.os-task');
            if (!b) return;
            const key = b.dataset.task || '';
            if (key.startsWith('pin:tab:')) { WM.openIE(key.slice(8)); return; }
            if (key.startsWith('pin:')) {
                const id = key.slice(4);
                if (id === 'ie') WM.openIE();
                else WM.open(id);
                return;
            }
            if (key.startsWith('win:')) {
                const id = key.slice(4);
                const w = WM.wins.get(id);
                if (!w) return;
                if (id === 'ie' && w.closed) { WM.openIE(); return; }
                if (w.minimized || WM.activeId !== id) WM.restore(id);
                else WM.minimize(id);
            }
        });
        taskbarEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tray]');
            if (b) {
                if (b.dataset.tray === 'volume') {
                    const muted = b.dataset.muted === '1';
                    b.dataset.muted = muted ? '0' : '1';
                    b.innerHTML = '<i class="fa-solid ' + (muted ? 'fa-volume-high' : 'fa-volume-xmark') + '"></i>';
                    b.title = muted ? 'Volume' : 'Volume: muted';
                } else if (b.dataset.tray === 'network') {
                    notify('Connected · Wi-Fi · 192.168.1.42', 'info');
                }
                return;
            }
            if (e.target.closest('#osTrayClock')) WM.open('calendar');
            if (e.target.closest('#osShowDesk')) toggleShowDesktop();
        });
    }
    function taskBtn(d) {
        const lk = d.look;
        const cls = ['os-task'];
        if (d.pinnedOnly) cls.push('pinned-only');
        if (d.active) cls.push('active');
        if (d.minimized) cls.push('minimized');
        const label = d.pinnedOnly ? '' : '<span class="t-label">' + escHtml(d.title) + '</span>';
        return '<button class="' + cls.join(' ') + '" type="button" data-task="' + escHtml(d.key) + '" title="' + escHtml(d.title) + '">' +
            '<span class="t-ic" style="' + iconStyle(lk) + '"><i class="' + lk.icon + '"></i></span>' + label + '</button>';
    }
    function renderTaskbar() {
        if (!taskAppsEl) return;
        const pinned = ['ie', 'tab:files', 'calculator', 'notepad', 'paint'];
        const list = [];
        const added = new Set();
        for (const p of pinned) {
            if (p === 'tab:files') {
                let onFiles = false;
                try { onFiles = typeof activeTab !== 'undefined' && activeTab === 'files'; } catch (_) {}
                list.push({ key: 'pin:tab:files', look: OS.LOOK.files, title: 'Files', pinnedOnly: true, active: WM.activeId === 'ie' && onFiles });
                continue;
            }
            const w = WM.wins.get(p);
            if (w && !w.closed) {
                added.add(p);
                list.push({ key: 'win:' + p, look: OS.LOOK[p], title: WM.titleOf(w), active: WM.activeId === p && !w.minimized, minimized: w.minimized });
            } else {
                list.push({ key: 'pin:' + p, look: OS.LOOK[p], title: OS.APPS[p].title, pinnedOnly: true });
            }
        }
        const extras = [];
        WM.wins.forEach((w, id) => {
            if (added.has(id) || w.closed || pinned.includes(id)) return;
            extras.push({ key: 'win:' + id, look: OS.LOOK[id] || OS.LOOK.calculator, title: WM.titleOf(w), active: WM.activeId === id && !w.minimized, minimized: w.minimized });
        });
        let html = list.map(taskBtn).join('');
        if (extras.length) html += '<span class="os-task-sep"></span>' + extras.map(taskBtn).join('');
        taskAppsEl.innerHTML = html;
    }
    function toggleShowDesktop() {
        if (peekIds) {
            const ids = peekIds; peekIds = null;
            ids.forEach((id) => { if (WM.isOpen(id)) WM.restore(id); });
            return;
        }
        const open = WM.listOpen().filter((w) => !w.minimized);
        if (!open.length) return;
        peekIds = open.map((w) => w.id);
        open.forEach((w) => WM.minimize(w.id));
    }

    /* ============================================================
       Start menu
       ============================================================ */
    const PROGRAM_DEFS = {
        getting: { label: 'Getting Started', look: 'ie', run: () => WM.openIE('home') },
        ie: { label: 'Internet Explorer', look: 'ie', run: () => WM.openIE('home') },
        files: { label: 'Files', look: 'files', run: () => WM.openIE('files') },
        games: { label: 'Games', look: 'games', run: () => WM.openIE('games') },
        proxy: { label: 'Proxy', look: 'proxy', run: () => WM.openIE('proxy') },
        dashboard: { label: 'Dashboard', look: 'dashboard', run: () => WM.openIE('dashboard') },
        calculator: { label: 'Calculator', look: 'calculator', run: () => WM.open('calculator') },
        notepad: { label: 'Notepad', look: 'notepad', run: () => WM.open('notepad') },
        paint: { label: 'Paint', look: 'paint', run: () => WM.open('paint') },
        clock: { label: 'Clock', look: 'clock', run: () => WM.open('clock') },
        timer: { label: 'Timer & Stopwatch', look: 'timer', run: () => WM.open('timer') },
        weather: { label: 'Weather', look: 'weather', run: () => WM.open('weather') },
        calendar: { label: 'Calendar', look: 'calendar', run: () => WM.open('calendar') },
        minesweeper: { label: 'Minesweeper', look: 'minesweeper', run: () => WM.open('minesweeper') },
        taskmgr: { label: 'Task Manager', look: 'taskmgr', run: () => WM.open('taskmgr') },
        cmd: { label: 'Command Prompt', look: 'cmd', run: () => WM.open('cmd') },
        recycle: { label: 'Recycle Bin', look: 'recycle', run: () => WM.open('recycle') },
        wikipedia: { label: 'Wikipedia', look: 'wikipedia', run: () => proxyGo('https://en.wikipedia.org/') },
        google: { label: 'Google', look: 'google', run: () => proxyGo('https://www.google.com/') },
        youtube: { label: 'YouTube', look: 'youtube', run: () => proxyGo('https://www.youtube.com/') },
        reddit: { label: 'Reddit', look: 'reddit', run: () => proxyGo('https://www.reddit.com/') }
    };
    const START_DEFAULT = ['getting', 'files', 'games', 'proxy', 'dashboard', 'calculator', 'notepad', 'paint', 'clock', 'timer', 'weather'];
    const START_GROUPS = [
        { name: 'Accessories', keys: ['calculator', 'notepad', 'paint', 'cmd', 'clock', 'calendar', 'timer', 'weather'] },
        { name: 'Games', keys: ['minesweeper', 'games'] },
        { name: 'System', keys: ['taskmgr', 'recycle', 'files'] },
        { name: 'Internet', keys: ['ie', 'proxy', 'dashboard', 'wikipedia', 'google', 'youtube', 'reddit'] }
    ];
    const START_RIGHT = [
        { label: 'Internet Explorer', run: () => WM.openIE('home') },
        { label: 'Wikipedia', run: () => proxyGo('https://en.wikipedia.org/') },
        { label: 'Documents', run: () => WM.open('notepad') },
        { label: 'Pictures', run: () => WM.open('paint') },
        { label: 'Music', run: () => WM.openIE('games') },
        { sep: true },
        { label: 'Computer', run: () => WM.openIE('files') },
        { label: 'Control Panel', run: () => WM.open('taskmgr') },
        { label: 'Devices and Printers', run: () => WM.open('recycle') },
        { label: 'Default Programs', run: () => WM.openIE('dashboard') },
        { label: 'Help and Support', run: () => WM.openIE('home') }
    ];
    function progBtnHtml(key) {
        const p = PROGRAM_DEFS[key], lk = OS.LOOK[p.look];
        return '<button class="sm-prog" type="button" data-prog="' + key + '">' +
            '<span class="ic" style="' + iconStyle(lk) + '"><i class="' + lk.icon + '"></i></span><span>' + escHtml(p.label) + '</span></button>';
    }
    function renderStartList() {
        const inp = $id('smSearch'), programs = $id('smPrograms'), allWrap = $id('smAllWrap'), allBtn = $id('smAllBtn');
        if (!programs) return;
        const q = inp ? inp.value.trim().toLowerCase() : '';
        if (q) {
            const matches = Object.keys(PROGRAM_DEFS).filter((k) => PROGRAM_DEFS[k].label.toLowerCase().includes(q));
            programs.innerHTML = matches.length ? matches.map(progBtnHtml).join('') : '<div class="sm-empty">No items match your search.</div>';
            allWrap.classList.add('hidden');
            return;
        }
        allWrap.classList.remove('hidden');
        if (startMode === 'all') {
            programs.innerHTML = START_GROUPS.map((g) =>
                '<div class="sm-group">' + escHtml(g.name) + '</div>' + g.keys.map(progBtnHtml).join('')).join('');
            allBtn.innerHTML = '<i class="fa-solid fa-arrow-left"></i><span>Back</span>';
        } else {
            programs.innerHTML = START_DEFAULT.map(progBtnHtml).join('');
            allBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i><span>All Programs</span>';
        }
        programs.scrollTop = 0;
    }
    function buildStartMenu() {
        startMenuEl = document.createElement('div');
        startMenuEl.className = 'os-startmenu hidden';
        startMenuEl.id = 'osStartMenu';
        startMenuEl.setAttribute('role', 'menu');
        startMenuEl.setAttribute('aria-label', 'Start menu');
        startMenuEl.innerHTML =
            '<div class="sm-left">' +
            '<div class="sm-programs" id="smPrograms"></div>' +
            '<div class="sm-all" id="smAllWrap"><button class="sm-allbtn" id="smAllBtn" type="button"></button></div>' +
            '<div class="sm-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="smSearch" type="text" placeholder="Search programs and files" aria-label="Search programs" autocomplete="off"></div>' +
            '</div>' +
            '<div class="sm-right">' +
            '<div class="sm-user"><div class="sm-avatar"><i class="fa-solid fa-user"></i></div><div class="sm-uname">ILS User</div></div>' +
            '<div class="sm-links" id="smLinks"></div>' +
            '<div class="sm-bottom">' +
            '<button class="sm-power" id="smPower" type="button"><i class="fa-solid fa-power-off"></i><span>Shut down</span></button>' +
            '<button class="sm-power-arrow" id="smPowerArrow" type="button" aria-label="Power options"><i class="fa-solid fa-caret-up"></i></button>' +
            '</div></div>';
        desktop.appendChild(startMenuEl);

        const linksEl = $id('smLinks');
        linksEl.innerHTML = START_RIGHT.map((it, i) => it.sep ? '<div class="sm-sep"></div>' : '<button class="sm-link" type="button" data-right="' + i + '">' + escHtml(it.label) + '</button>').join('');
        linksEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-right]');
            if (!b) return;
            const it = START_RIGHT[Number(b.dataset.right)];
            closeStart();
            if (it && it.run) it.run();
        });
        $id('smPrograms').addEventListener('click', (e) => {
            const b = e.target.closest('[data-prog]');
            if (!b) return;
            const def = PROGRAM_DEFS[b.dataset.prog];
            closeStart();
            if (def && def.run) def.run();
        });
        $id('smAllBtn').addEventListener('click', () => {
            const inp = $id('smSearch');
            if (inp && inp.value) { inp.value = ''; startMode = 'default'; }
            else startMode = startMode === 'all' ? 'default' : 'all';
            renderStartList();
        });
        const searchInput = $id('smSearch');
        searchInput.addEventListener('input', renderStartList);
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const first = $id('smPrograms').querySelector('.sm-prog');
                if (first) first.click();
            }
        });
        $id('smPower').addEventListener('click', () => powerAction('shutdown'));
        powerMenuEl = document.createElement('div');
        powerMenuEl.className = 'os-menu sm-powermenu hidden';
        powerMenuEl.innerHTML = [
            { k: 'logoff', l: 'Log off', i: 'fa-solid fa-arrow-right-from-bracket' },
            { k: 'sleep', l: 'Sleep', i: 'fa-solid fa-moon' },
            { k: 'restart', l: 'Restart', i: 'fa-solid fa-rotate-right' },
            { k: 'shutdown', l: 'Shut down', i: 'fa-solid fa-power-off' }
        ].map((it) => '<button class="os-menu-item" type="button" data-power="' + it.k + '"><i class="' + it.i + '"></i><span>' + it.l + '</span></button>').join('');
        startMenuEl.querySelector('.sm-bottom').appendChild(powerMenuEl);
        $id('smPowerArrow').addEventListener('click', (e) => {
            e.stopPropagation();
            powerMenuEl.classList.toggle('hidden');
        });
        powerMenuEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-power]');
            if (!b) return;
            powerMenuEl.classList.add('hidden');
            powerAction(b.dataset.power);
        });
    }
    function toggleStart(force) {
        const show = force === undefined ? startMenuEl.classList.contains('hidden') : !!force;
        startMenuEl.classList.toggle('hidden', !show);
        if (startBtn) {
            startBtn.classList.toggle('open', show);
            startBtn.setAttribute('aria-expanded', String(show));
        }
        if (powerMenuEl) powerMenuEl.classList.add('hidden');
        if (show) {
            const inp = $id('smSearch');
            if (inp) inp.value = '';
            startMode = 'default';
            renderStartList();
        }
    }
    function closeStart() { if (startMenuEl) toggleStart(false); }

    /* ============================================================
       Power overlay
       ============================================================ */
    function powerAction(kind) {
        closeStart();
        if (!powerEl) {
            powerEl = document.createElement('div');
            powerEl.className = 'os-power hidden';
            powerEl.addEventListener('click', () => { if (powerEl.dataset.state === 'wake') wake(); });
            document.body.appendChild(powerEl);
        }
        const labels = { shutdown: 'Shutting down…', restart: 'Restarting…', logoff: 'Logging off…', sleep: 'Sleeping…' };
        powerEl.dataset.state = 'busy';
        powerEl.classList.remove('hidden');
        powerEl.innerHTML = '<div class="pow-spin" aria-hidden="true"></div><div class="pow-msg">' + labels[kind] + '</div>';
        if (kind === 'sleep') {
            setTimeout(() => {
                if (!powerEl || powerEl.dataset.state !== 'busy') return;
                powerEl.dataset.state = 'wake';
                powerEl.innerHTML = '<div class="pow-msg"><i class="fa-solid fa-moon" aria-hidden="true"></i></div><div class="pow-msg" style="font-size:18px">Sleeping</div><div class="pow-sub">Click anywhere to wake up.</div>';
            }, 700);
            return;
        }
        WM.closeAll();
        setTimeout(() => {
            if (!powerEl || powerEl.dataset.state !== 'busy') return;
            powerEl.dataset.state = 'wake';
            powerEl.innerHTML = '<button class="pow-btn" type="button" aria-label="Power on"><i class="fa-solid fa-power-off" aria-hidden="true"></i></button>' +
                '<div class="pow-sub">' + (kind === 'restart' ? 'Restart complete. Click the power button to continue.' : 'Click the power button to turn the desktop back on.') + '</div>';
        }, kind === 'restart' ? 1400 : 1600);
    }
    function wake() {
        if (!powerEl) return;
        powerEl.dataset.state = '';
        powerEl.classList.add('hidden');
        powerEl.innerHTML = '';
        updateClocks();
        updateSystemWidgets();
        notify('Welcome back to i love studying', 'info');
    }

    /* ============================================================
       Desktop context menu
       ============================================================ */
    function closeContextMenu() {
        if (contextMenuEl) { contextMenuEl.remove(); contextMenuEl = null; }
    }
    function showContextMenu(x, y, items) {
        closeContextMenu();
        contextMenuEl = document.createElement('div');
        contextMenuEl.className = 'os-menu';
        contextMenuEl.setAttribute('role', 'menu');
        contextMenuEl.innerHTML = items.map((it, i) => it.sep ? '<div class="os-menu-sep"></div>' :
            '<button class="os-menu-item" type="button" role="menuitem" data-ci="' + i + '">' +
            (it.icon ? '<i class="' + it.icon + '"></i>' : '') + '<span>' + escHtml(it.label) + '</span></button>').join('');
        document.body.appendChild(contextMenuEl);
        const r = contextMenuEl.getBoundingClientRect();
        contextMenuEl.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 6)) + 'px';
        contextMenuEl.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 46)) + 'px';
        contextMenuEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-ci]');
            if (!b) return;
            const it = items[Number(b.dataset.ci)];
            closeContextMenu();
            if (it && it.action) it.action();
        });
    }

    /* ============================================================
       Global events + init
       ============================================================ */
    function syncIETitle() {
        const wt = document.querySelector('.ie-window .win-title');
        const txt = (wt && wt.textContent) || 'Internet Explorer';
        const w = WM.wins.get('ie');
        if (w && w.titleEl) w.titleEl.textContent = txt;
        renderTaskbar();
    }

    function bindGlobalEvents() {
        document.addEventListener('pointerdown', (e) => {
            const t = e.target;
            if (contextMenuEl && !contextMenuEl.contains(t)) closeContextMenu();
            if (startMenuEl && !startMenuEl.classList.contains('hidden')) {
                if (!startMenuEl.contains(t) && !(t.closest && t.closest('#osStartBtn'))) closeStart();
            }
            if (powerMenuEl && !powerMenuEl.classList.contains('hidden')) {
                if (!powerMenuEl.contains(t) && !(t.closest && t.closest('#smPowerArrow'))) powerMenuEl.classList.add('hidden');
            }
            if (!(t.closest && t.closest('.os-icon'))) {
                iconsEl.querySelectorAll('.os-icon.sel').forEach((x) => x.classList.remove('sel'));
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (contextMenuEl) { closeContextMenu(); return; }
            if (powerMenuEl && !powerMenuEl.classList.contains('hidden')) { powerMenuEl.classList.add('hidden'); return; }
            if (startMenuEl && !startMenuEl.classList.contains('hidden')) closeStart();
        });
        desktop.addEventListener('contextmenu', (e) => {
            if (e.target.closest && e.target.closest('.os-window, .os-taskbar, .os-startmenu, .os-power')) return;
            e.preventDefault();
            showContextMenu(e.clientX, e.clientY, [
                { label: 'Refresh', icon: 'fa-solid fa-rotate-right', action: () => { OS.Weather.load(); updateClocks(); updateSystemWidgets(); } },
                { sep: true },
                { label: 'Open Internet Explorer', icon: 'fa-solid fa-globe', action: () => WM.openIE('home') },
                { label: 'Open Files', icon: 'fa-solid fa-folder', action: () => WM.openIE('files') },
                { sep: true },
                { label: 'Calculator', icon: 'fa-solid fa-calculator', action: () => WM.open('calculator') },
                { label: 'Notepad', icon: 'fa-solid fa-pen-to-square', action: () => WM.open('notepad') },
                { label: 'Command Prompt', icon: 'fa-solid fa-terminal', action: () => WM.open('cmd') }
            ]);
        });
    }

    function init() {
        document.body.classList.add('os-body');
        WM.init();
        WM.onChange(renderTaskbar);
        buildDesktopIcons();
        buildWidgets();
        buildTaskbar();
        buildStartMenu();
        bindGlobalEvents();
        renderTaskbar();
        syncIETitle();
        const wt = document.querySelector('.ie-window .win-title');
        if (wt && window.MutationObserver) new MutationObserver(syncIETitle).observe(wt, { childList: true, characterData: true, subtree: true });
        updateClocks();
        setInterval(updateClocks, 500);
        updateSystemWidgets();
        setInterval(updateSystemWidgets, 1000);
        OS.Timers.onChange(updateTimerWidget);
        updateTimerWidget();
        OS.Weather.on(renderWeatherWidget);
        OS.Weather.load();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
