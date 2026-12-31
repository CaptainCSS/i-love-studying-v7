/* i love studying v7 — OS apps part 2: Minesweeper, Task Manager, Command Prompt, Weather, Recycle Bin */
(function () {
    'use strict';
    const OS = window.OS;
    const { escHtml, pad2, notify } = OS.util;
    OS.APPS = OS.APPS || {};
    const APPS = OS.APPS;

    /* ============================================================
       Minesweeper
       ============================================================ */
    function buildMines(root, api) {
        root.classList.add('app-root', 'app-mines');
        const W = 9, H = 9, MINES = 10;
        root.innerHTML =
            '<div class="mines-top">' +
            '<div class="mines-led" data-el="m-left">010</div>' +
            '<button class="mines-face" type="button" data-el="m-face" aria-label="New game"><i class="fa-solid fa-face-smile"></i></button>' +
            '<div class="mines-led" data-el="m-time">000</div>' +
            '</div>' +
            '<div class="mines-grid" data-el="m-grid"></div>' +
            '<div class="mines-foot" data-el="m-foot">Left-click to reveal · Right-click to flag</div>';
        const gridEl = root.querySelector('[data-el="m-grid"]');
        const leftEl = root.querySelector('[data-el="m-left"]');
        const faceEl = root.querySelector('[data-el="m-face"]');
        const timeEl = root.querySelector('[data-el="m-time"]');
        const footEl = root.querySelector('[data-el="m-foot"]');
        let cells = [], state = 'new', flags = 0, revealed = 0, startAt = 0, iv = null;
        function stopTimer() { if (iv) { clearInterval(iv); iv = null; } }
        function reset() {
            stopTimer();
            state = 'new'; flags = 0; revealed = 0; startAt = 0;
            timeEl.textContent = '000'; leftEl.textContent = '010';
            faceEl.innerHTML = '<i class="fa-solid fa-face-smile"></i>';
            footEl.textContent = 'Left-click to reveal · Right-click to flag';
            cells = Array.from({ length: W * H }, () => ({ mine: false, rev: false, flag: false, adj: 0 }));
            gridEl.innerHTML = cells.map((_, i) => '<button class="mines-cell" type="button" data-i="' + i + '" aria-label="Cell ' + (i + 1) + '"></button>').join('');
        }
        function neighbors(i) {
            const x = i % W, y = Math.floor(i / W), out = [];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = x + dx, ny = y + dy;
                if (nx >= 0 && nx < W && ny >= 0 && ny < H) out.push(ny * W + nx);
            }
            return out;
        }
        function place(safeIdx) {
            const banned = new Set([safeIdx, ...neighbors(safeIdx)]);
            cells.forEach((c, i) => { if (c.flag) banned.add(i); });
            let placed = 0;
            while (placed < MINES) {
                const i = Math.floor(Math.random() * W * H);
                if (banned.has(i) || cells[i].mine) continue;
                cells[i].mine = true; placed++;
            }
            cells.forEach((c, i) => { c.adj = c.mine ? 0 : neighbors(i).filter((n) => cells[n].mine).length; });
        }
        function ensureTimer() {
            if (iv) return;
            startAt = Date.now();
            iv = setInterval(() => {
                const s = Math.min(999, Math.floor((Date.now() - startAt) / 1000));
                timeEl.textContent = String(s).padStart(3, '0');
            }, 500);
        }
        function drawCell(i) {
            const c = cells[i], el = gridEl.children[i];
            if (!el) return;
            el.className = 'mines-cell';
            el.innerHTML = '';
            if (c.rev) {
                el.classList.add('revealed');
                if (c.mine) { el.classList.add('mine'); el.innerHTML = '<i class="fa-solid fa-bomb"></i>'; }
                else if (c.adj > 0) { el.classList.add('n' + c.adj); el.textContent = c.adj; }
            } else if (c.flag) {
                el.classList.add('flagged');
                el.innerHTML = '<i class="fa-solid fa-flag"></i>';
            }
        }
        function lose(hitIdx) {
            state = 'lost'; stopTimer();
            cells.forEach((c, i) => { if (c.mine && !c.flag) { c.rev = true; drawCell(i); } });
            const hit = gridEl.children[hitIdx];
            if (hit) hit.classList.add('boom');
            faceEl.innerHTML = '<i class="fa-solid fa-face-dizzy"></i>';
            footEl.textContent = 'Boom! Click the smiley to try again.';
        }
        function openCell(i) {
            const c = cells[i];
            if (!c || c.rev || c.flag) return;
            c.rev = true; revealed++;
            drawCell(i);
            if (c.mine) { lose(i); return; }
            if (c.adj === 0) neighbors(i).forEach(openCell);
        }
        function winGame() {
            state = 'won'; stopTimer();
            cells.forEach((c, i) => { if (c.mine && !c.flag) { c.flag = true; drawCell(i); } });
            leftEl.textContent = '000';
            faceEl.innerHTML = '<i class="fa-solid fa-face-grin-stars"></i>';
            footEl.textContent = 'You cleared the board! Click the smiley for a new game.';
        }
        gridEl.addEventListener('click', (e) => {
            const b = e.target.closest('.mines-cell');
            if (!b || state === 'won' || state === 'lost') return;
            const i = Number(b.dataset.i);
            const c = cells[i];
            if (!c || c.rev || c.flag) return;
            if (state === 'new') { place(i); state = 'playing'; ensureTimer(); }
            openCell(i);
            if (state === 'playing' && revealed >= W * H - MINES) winGame();
        });
        gridEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const b = e.target.closest('.mines-cell');
            if (!b || state === 'won' || state === 'lost') return;
            const i = Number(b.dataset.i);
            const c = cells[i];
            if (!c || c.rev) return;
            c.flag = !c.flag;
            flags += c.flag ? 1 : -1;
            leftEl.textContent = String(Math.max(0, MINES - flags)).padStart(3, '0');
            drawCell(i);
        });
        faceEl.addEventListener('click', reset);
        api.onClose(stopTimer);
        reset();
    }
    APPS.minesweeper = { id: 'minesweeper', title: 'Minesweeper', icon: OS.LOOK.minesweeper.icon, w: 362, h: 430, minW: 330, minH: 400, build: buildMines };

    /* ============================================================
       Task Manager
       ============================================================ */
    function buildTaskMgr(root, api) {
        root.classList.add('app-root', 'app-taskmgr');
        let selectedId = null, closed = false;
        const menu = OS.buildMenuBar([
            { label: 'File', items: [
                { label: 'New Task…', icon: 'fa-solid fa-terminal', action: () => OS.WM.open('cmd') },
                { sep: true },
                { label: 'Exit Task Manager', icon: 'fa-solid fa-xmark', action: () => api.close() }
            ] },
            { label: 'Options', items: [{ label: 'Always On Top', action: () => notify('Task Manager stays on top of other windows in spirit.', 'info') }] },
            { label: 'View', items: [{ label: 'Refresh Now', icon: 'fa-solid fa-rotate-right', action: () => { updateApps(); updatePerf(); } }] },
            { label: 'Help', items: [{ label: 'About Task Manager', icon: 'fa-solid fa-circle-info', action: () => notify('Task Manager · i love studying v7', 'info') }] }
        ]);
        const tabs = document.createElement('div');
        tabs.className = 'app-tabs';
        tabs.innerHTML = '<button class="app-tab active" type="button" data-tmtab="apps">Applications</button><button class="app-tab" type="button" data-tmtab="perf">Performance</button>';
        const appsPane = document.createElement('div');
        appsPane.className = 'tm-pane';
        appsPane.dataset.tmpane = 'apps';
        appsPane.innerHTML =
            '<div class="tm-apps-wrap"><table class="tm-table"><thead><tr><th>Task</th><th>Status</th></tr></thead><tbody></tbody></table></div>' +
            '<div class="tm-actions"><button class="btn" type="button" data-tm="switch" disabled>Switch To</button><button class="btn" type="button" data-tm="end" disabled>End Task</button></div>';
        const perfPane = document.createElement('div');
        perfPane.className = 'tm-pane hidden';
        perfPane.dataset.tmpane = 'perf';
        perfPane.innerHTML =
            '<div class="tm-perf"><div class="tm-graphs">' +
            '<div class="tm-graph-box"><div class="tm-graph-title">CPU Usage History</div><canvas data-el="tm-cpu"></canvas></div>' +
            '<div class="tm-graph-box"><div class="tm-graph-title">Memory Usage History</div><canvas data-el="tm-mem"></canvas></div>' +
            '</div><div class="tm-stats">' +
            '<div class="tm-stat"><span>CPU Usage</span><b data-el="tm-cpu-pct">0%</b></div>' +
            '<div class="tm-stat"><span>Memory</span><b data-el="tm-mem-pct">0%</b></div>' +
            '<div class="tm-stat"><span>Processes</span><b data-el="tm-procs">0</b></div>' +
            '<div class="tm-sys"><strong>System</strong><br>ILS Desktop · i love studying v7<br><br>' +
            '<strong>User</strong><br><span data-el="tm-user">' + escHtml((window.OS && OS.auth && OS.auth.getUser() && (OS.auth.getUser().displayName || OS.auth.getUser().username)) || 'ILS User') + '</span><br><br><strong>Uptime</strong><br><span data-el="tm-uptime">0:00:00</span><br><br>' +
            '<strong>Windows open</strong><br><span data-el="tm-wincount">0</span></div>' +
            '</div></div>';
        root.append(menu, tabs, appsPane, perfPane);
        const tbody = appsPane.querySelector('tbody');
        const switchBtn = appsPane.querySelector('[data-tm="switch"]');
        const endBtn = appsPane.querySelector('[data-tm="end"]');
        function updateApps() {
            const open = OS.WM.listOpen();
            if (selectedId && !open.some((w) => w.id === selectedId)) selectedId = null;
            tbody.innerHTML = open.map((w) => {
                const lk = OS.LOOK[w.id] || OS.LOOK.calculator;
                return '<tr data-win="' + w.id + '"' + (w.id === selectedId ? ' class="sel"' : '') + '>' +
                    '<td><span class="tm-ic" style="--ic1:' + lk.ic1 + ';--ic2:' + lk.ic2 + '"><i class="' + lk.icon + '"></i></span>' + escHtml(OS.WM.titleOf(w)) + '</td>' +
                    '<td class="tm-status">Running</td></tr>';
            }).join('');
            if (!open.length) tbody.innerHTML = '<tr><td colspan="2" style="color:#6a7c8e">No tasks are running.</td></tr>';
            switchBtn.disabled = !selectedId;
            endBtn.disabled = !selectedId;
        }
        function fmtUp(sec) {
            const s = Math.floor(sec);
            return Math.floor(s / 3600) + ':' + pad2(Math.floor((s % 3600) / 60)) + ':' + pad2(s % 60);
        }
        function updatePerf() {
            if (closed || perfPane.classList.contains('hidden')) return;
            const cpuCanvas = perfPane.querySelector('[data-el="tm-cpu"]');
            const memCanvas = perfPane.querySelector('[data-el="tm-mem"]');
            OS.drawTaskGraph(cpuCanvas, OS.sys.cpuHist);
            OS.drawTaskGraph(memCanvas, OS.sys.memHist);
            perfPane.querySelector('[data-el="tm-cpu-pct"]').textContent = Math.round(OS.sys.cpu) + '%';
            perfPane.querySelector('[data-el="tm-mem-pct"]').textContent = Math.round(OS.sys.mem) + '%';
            perfPane.querySelector('[data-el="tm-procs"]').textContent = String(48 + OS.WM.listOpen().length * 3);
            perfPane.querySelector('[data-el="tm-uptime"]').textContent = fmtUp(OS.sys.uptime());
            perfPane.querySelector('[data-el="tm-wincount"]').textContent = String(OS.WM.listOpen().length);
        }
        tabs.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tmtab]');
            if (!b) return;
            const name = b.dataset.tmtab;
            tabs.querySelectorAll('.app-tab').forEach((x) => x.classList.toggle('active', x === b));
            appsPane.classList.toggle('hidden', name !== 'apps');
            perfPane.classList.toggle('hidden', name !== 'perf');
            if (name === 'perf') setTimeout(updatePerf, 30);
        });
        tbody.addEventListener('click', (e) => {
            const row = e.target.closest('tr[data-win]');
            if (!row) return;
            selectedId = row.dataset.win;
            tbody.querySelectorAll('tr').forEach((r) => r.classList.toggle('sel', r === row));
            switchBtn.disabled = false; endBtn.disabled = false;
        });
        tbody.addEventListener('dblclick', (e) => {
            const row = e.target.closest('tr[data-win]');
            if (row) OS.WM.restore(row.dataset.win);
        });
        appsPane.querySelector('.tm-actions').addEventListener('click', (e) => {
            const b = e.target.closest('[data-tm]');
            if (!b || !selectedId) return;
            if (b.dataset.tm === 'switch') OS.WM.restore(selectedId);
            else if (b.dataset.tm === 'end') { OS.WM.close(selectedId); selectedId = null; updateApps(); }
        });
        const offWM = OS.WM.onChange(() => { if (!closed && !appsPane.classList.contains('hidden')) updateApps(); });
        const iv = setInterval(() => { updateApps(); updatePerf(); }, 900);
        OS.sys.onTick = updatePerf;
        api.onClose(() => {
            closed = true;
            clearInterval(iv);
            offWM();
            if (OS.sys.onTick === updatePerf) OS.sys.onTick = null;
            if (menu._destroy) menu._destroy();
        });
        updateApps();
    }
    APPS.taskmgr = { id: 'taskmgr', title: 'Task Manager', icon: OS.LOOK.taskmgr.icon, w: 540, h: 470, minW: 400, minH: 330, build: buildTaskMgr };

    /* ============================================================
       Command Prompt
       ============================================================ */
    function buildCmd(root, api) {
        root.classList.add('app-root', 'app-cmd');
        const PROMPT = 'C:\\Users\\ILS>';
        root.innerHTML = '<div class="cmd-out"></div><div class="cmd-line"><span class="cmd-prompt">' + PROMPT + '</span>' +
            '<input class="cmd-input" type="text" autocomplete="off" spellcheck="false" aria-label="Command input"></div>';
        const out = root.querySelector('.cmd-out');
        const input = root.querySelector('.cmd-input');
        const history = [];
        let histIdx = -1;
        function print(text) {
            out.appendChild(document.createTextNode(String(text) + '\n'));
            root.scrollTop = root.scrollHeight;
        }
        function banner() {
            print('Microsoft Windows [Version 6.1.7601] (ILS Desktop)');
            print('Type "help" to see the commands. Try "open calc" or "open notepad".');
            print('');
        }
        function oldAppsOn() { return !!(OS.prefs && OS.prefs.get('oldApps')); }
        function resolveApp(name) {
            const n = String(name || '').toLowerCase();
            const tabs = { ie: 'home', internet: 'home', home: 'home', files: 'files', explorer: 'files', games: 'games', proxy: 'proxy', links: 'links' };
            if (tabs[n] === 'files' && !oldAppsOn()) return null;
            if (tabs[n]) return { tab: tabs[n] };
            const plus = {
                calculator: 'calculator', calc: 'calculator', notepad: 'notepad', paint: 'paint', clock: 'clock',
                timer: 'timer', stopwatch: 'timer', calendar: 'calendar', minesweeper: 'minesweeper', mines: 'minesweeper',
                taskmgr: 'taskmgr', task: 'taskmgr', weather: 'weather', recycle: 'recycle', bin: 'recycle'
            };
            if (plus[n]) return { app: plus[n] };
            return null;
        }
        function openTarget(t) {
            if (t.tab) OS.WM.openIE(t.tab);
            else OS.WM.open(t.app);
        }
        function run(raw) {
            const line = raw.trim();
            if (!line) return;
            const m = line.match(/^(\S+)\s*([\s\S]*)$/);
            const cmd = m[1].toLowerCase();
            const rest = (m[2] || '').trim();
            switch (cmd) {
                case 'help':
                    print('Available commands:');
                    print('  help              Show this list');
                    print('  cls               Clear the screen');
                    print('  echo <text>       Print text');
                    print('  date / time       Show the date or time');
                    print('  ver               Show the version');
                    print('  whoami            Show the current user');
                    print('  dir               List desktop shortcuts');
                    print('  ipconfig          Show network details');
                    print('  open <name>       Open an app or tab');
                    print('                    (calc, notepad, paint, clock, timer, calendar,');
                    print('                     minesweeper, taskmgr, weather, recycle,');
                    print('                     ie, ' + (oldAppsOn() ? 'files, ' : '') + 'games, proxy, links)');
                    print('  exit              Close Command Prompt');
                    break;
                case 'cls': case 'clear': out.textContent = ''; break;
                case 'echo': print(rest); break;
                case 'date': print(new Date().toDateString()); break;
                case 'time': print(new Date().toLocaleTimeString()); break;
                case 'ver': print('Microsoft Windows [Version 6.1.7601]'); print('i love studying desktop shell'); break;
                case 'whoami': print('ils-pc\\ils user'); break;
                case 'dir': case 'ls':
                    print(' Desktop shortcuts:');
                    print('   getting-started   ' + (oldAppsOn() ? 'files      ' : '           ') + ' games       proxy');
                    print('   links             calculator  notepad     paint');
                    print('   clock             timer       calendar    weather');
                    print('   minesweeper       taskmgr     cmd         recycle');
                    print('   wikipedia         google      youtube     reddit');
                    break;
                case 'ipconfig':
                    print('');
                    print('Windows IP Configuration');
                    print('');
                    print('Wireless LAN adapter Wi-Fi:');
                    print('   Connection-specific DNS Suffix  . : ils.local');
                    print('   IPv4 Address. . . . . . . . . . . : 192.168.1.42');
                    print('   Subnet Mask . . . . . . . . . . . : 255.255.255.0');
                    print('   Default Gateway . . . . . . . . . : 192.168.1.1');
                    break;
                case 'open': case 'start': {
                    if (!rest) { print('Usage: open <name>   (try: open calc)'); break; }
                    const t = resolveApp(rest);
                    if (!t) print('Unknown app "' + rest + '". Type "dir" to see the shortcuts.');
                    else { print('Opening ' + rest + '…'); openTarget(t); }
                    break;
                }
                case 'calc': OS.WM.open('calculator'); break;
                case 'notepad': OS.WM.open('notepad'); break;
                case 'exit': api.close(); return;
                default:
                    print("'" + cmd + "' is not recognized as an internal or external command.");
            }
        }
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const v = input.value;
                print(PROMPT + v);
                if (v.trim()) { history.push(v); histIdx = history.length; }
                input.value = '';
                run(v);
                root.scrollTop = root.scrollHeight;
                e.preventDefault();
            } else if (e.key === 'ArrowUp') {
                if (history.length) { histIdx = Math.max(0, histIdx - 1); input.value = history[histIdx] || ''; }
                e.preventDefault();
            } else if (e.key === 'ArrowDown') {
                if (history.length) { histIdx = Math.min(history.length, histIdx + 1); input.value = history[histIdx] || ''; }
                e.preventDefault();
            }
        });
        root.addEventListener('click', () => { try { input.focus(); } catch (_) {} });
        banner();
        setTimeout(() => { try { input.focus(); } catch (_) {} }, 60);
    }
    APPS.cmd = { id: 'cmd', title: 'Command Prompt', icon: OS.LOOK.cmd.icon, w: 660, h: 420, minW: 360, minH: 220, build: buildCmd };

    /* ============================================================
       Weather
       ============================================================ */
    function buildWeather(root, api) {
        root.classList.add('app-root', 'app-weather');
        root.innerHTML =
            '<div class="wx-top">' +
            '<input type="text" data-el="wx-search" placeholder="Search a city, like Redmond" aria-label="Search a city" autocomplete="off">' +
            '<button class="btn" type="button" data-el="wx-go">Go</button>' +
            '<button class="btn" type="button" data-el="wx-loc" title="Use my location" aria-label="Use my location"><i class="fa-solid fa-location-crosshairs"></i></button>' +
            '</div>' +
            '<div data-el="wx-content"></div>' +
            '<div class="wx-msg" data-el="wx-msg"></div>';
        const content = root.querySelector('[data-el="wx-content"]');
        const msg = root.querySelector('[data-el="wx-msg"]');
        const searchInput = root.querySelector('[data-el="wx-search"]');
        const goBtn = root.querySelector('[data-el="wx-go"]');
        const locBtn = root.querySelector('[data-el="wx-loc"]');
        function render(W) {
            const city = W.loc.name;
            if (W.data) {
                const cur = W.data.current, daily = W.data.daily;
                const info = OS.weatherInfo(cur.weather_code);
                const days = daily.time.map((t, i) => ({ t, code: daily.weather_code[i], max: daily.temperature_2m_max[i], min: daily.temperature_2m_min[i] }));
                content.innerHTML =
                    '<div class="wx-now"><div>' +
                    '<div class="wx-city">' + escHtml(city) + '</div>' +
                    '<div class="wx-temp">' + Math.round(cur.temperature_2m) + '<small>°F</small></div>' +
                    '<div class="wx-cond">' + escHtml(info.label) + '</div>' +
                    '<div class="wx-hilo">High ' + Math.round(days[0].max) + '°F · Low ' + Math.round(days[0].min) + '°F</div>' +
                    '</div><div class="wx-ico ' + info.cls + '"><i class="' + info.icon + '"></i></div></div>' +
                    '<div class="wx-details">' +
                    '<div class="wx-detail"><div class="dl">Feels like</div><div class="dv">' + Math.round(cur.apparent_temperature) + '°F</div></div>' +
                    '<div class="wx-detail"><div class="dl">Humidity</div><div class="dv">' + Math.round(cur.relative_humidity_2m) + '%</div></div>' +
                    '<div class="wx-detail"><div class="dl">Wind</div><div class="dv">' + Math.round(cur.wind_speed_10m) + ' mph</div></div>' +
                    '</div>' +
                    '<div class="wx-forecast">' + days.map((d, i) => {
                        const di = OS.weatherInfo(d.code);
                        const date = new Date(d.t + 'T12:00:00');
                        return '<div class="wx-day"><div class="dn">' + (i === 0 ? 'Today' : date.toLocaleDateString([], { weekday: 'short' })) + '</div>' +
                            '<i class="' + di.icon + ' ' + di.cls + '"></i>' +
                            '<div class="dt"><b>' + Math.round(d.max) + '°</b> <span>' + Math.round(d.min) + '°</span></div></div>';
                    }).join('') + '</div>';
            } else {
                content.innerHTML =
                    '<div class="wx-now"><div><div class="wx-city">' + escHtml(city) + '</div>' +
                    '<div class="wx-temp">--<small>°F</small></div><div class="wx-cond">' + (W.loading ? 'Loading…' : 'No data yet') + '</div></div>' +
                    '<div class="wx-ico"><i class="fa-solid fa-cloud-sun"></i></div></div>';
            }
            msg.className = 'wx-msg' + (W.error ? ' err' : '');
            msg.textContent = W.error || (W.loading ? 'Updating the forecast…' : '');
        }
        async function doSearch() {
            const q = searchInput.value.trim();
            if (!q) return;
            msg.className = 'wx-msg'; msg.textContent = 'Looking for "' + q + '"…';
            try {
                await OS.Weather.search(q);
                searchInput.value = '';
            } catch (err) {
                msg.className = 'wx-msg err'; msg.textContent = 'City not found. Try another name.';
            }
        }
        goBtn.addEventListener('click', doSearch);
        searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
        locBtn.addEventListener('click', () => {
            if (!navigator.geolocation) { msg.className = 'wx-msg err'; msg.textContent = 'This browser cannot find your location.'; return; }
            msg.className = 'wx-msg'; msg.textContent = 'Getting your location…';
            navigator.geolocation.getCurrentPosition(
                (pos) => OS.Weather.setCoords(pos.coords.latitude, pos.coords.longitude),
                () => { msg.className = 'wx-msg err'; msg.textContent = 'Location was blocked. Search for a city instead.'; },
                { timeout: 9000 }
            );
        });
        const un = OS.Weather.on(render);
        api.onClose(un);
        if (!OS.Weather.data && !OS.Weather.loading) OS.Weather.load();
    }
    APPS.weather = { id: 'weather', title: 'Weather', icon: OS.LOOK.weather.icon, w: 530, h: 510, minW: 360, minH: 420, build: buildWeather };

    /* ============================================================
       Recycle Bin
       ============================================================ */
    function buildRecycle(root) {
        root.classList.add('app-root', 'app-recycle');
        root.innerHTML =
            '<i class="fa-solid fa-trash-can bin" aria-hidden="true"></i>' +
            '<h3>Recycle Bin is empty</h3>' +
            '<p>Nothing here right now. Items you delete will show up here.</p>';
    }
    APPS.recycle = { id: 'recycle', title: 'Recycle Bin', icon: OS.LOOK.recycle.icon, w: 430, h: 300, minW: 300, minH: 220, build: buildRecycle };

    /* ============================================================
       Settings
       ============================================================ */
    function buildSettings(root, api) {
        root.classList.add('app-root', 'app-settings');
        root.innerHTML =
            '<div class="settings-shell">' +
            '<nav class="settings-nav" aria-label="Settings sections">' +
            '<div class="settings-nav-title">Settings</div>' +
            '<button class="settings-nav-item active" type="button" data-section="user" aria-current="page"><i class="fa-solid fa-user" aria-hidden="true"></i><span>User settings</span></button>' +
            '<button class="settings-nav-item" type="button" data-section="prefs"><i class="fa-solid fa-sliders" aria-hidden="true"></i><span>Preferences</span></button>' +
            '<div class="settings-nav-note">More settings will be added here later.</div>' +
            '</nav>' +
            '<div class="settings-pane">' +
            '<div data-pane="user">' +
            '<h2 class="settings-heading">User settings</h2>' +
            '<div class="settings-form-host" data-el="settings-host"></div>' +
            '</div>' +
            '<div data-pane="prefs" class="hidden">' +
            '<h2 class="settings-heading">Preferences</h2>' +
            '<label class="settings-toggle">' +
            '<input type="checkbox" data-el="pref-old-apps">' +
            '<span class="settings-toggle-text"><strong>Show old and unused apps that have since been removed</strong>' +
            '<span class="settings-toggle-desc">Brings back removed apps like Files on the desktop, taskbar, Start menu and Internet Explorer.</span></span>' +
            '</label>' +
            '</div>' +
            '</div>' +
            '</div>';
        const host = root.querySelector('[data-el="settings-host"]');
        const prefBox = root.querySelector('[data-el="pref-old-apps"]');

        // Sidebar section switching
        const navItems = root.querySelectorAll('.settings-nav-item');
        const panes = root.querySelectorAll('[data-pane]');
        navItems.forEach((btn) => {
            btn.addEventListener('click', () => {
                const section = btn.dataset.section;
                navItems.forEach((b) => {
                    const on = b === btn;
                    b.classList.toggle('active', on);
                    if (on) b.setAttribute('aria-current', 'page');
                    else b.removeAttribute('aria-current');
                });
                panes.forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== section));
            });
        });

        // Preferences
        const prefs = OS.prefs;
        const syncPrefs = () => { if (prefBox && prefs) prefBox.checked = !!prefs.get('oldApps'); };
        syncPrefs();
        let offPrefs = null;
        if (prefBox && prefs) {
            prefBox.addEventListener('change', () => prefs.set('oldApps', prefBox.checked));
            offPrefs = prefs.onChange(syncPrefs);
        }

        const auth = OS.auth;
        let offAuth = null, mounted = null;
        if (host) {
            if (!auth || typeof auth.attachAccountForm !== 'function') {
                host.innerHTML = '<p class="settings-msg">Account settings are not ready right now.</p>';
            } else {
                mounted = auth.attachAccountForm(host);
                if (!mounted) host.innerHTML = '<p class="settings-msg">Account settings are not ready right now.</p>';
                else if (typeof auth.onChange === 'function') offAuth = auth.onChange(() => mounted.refresh());
            }
        }
        if (api && typeof api.onClose === 'function') {
            api.onClose(() => { if (offAuth) offAuth(); if (offPrefs) offPrefs(); if (mounted) mounted.detach(); });
        }
    }
    APPS.settings = { id: 'settings', title: 'Settings', icon: OS.LOOK.settings.icon, w: 560, h: 540, minW: 420, minH: 400, build: buildSettings };

    /* IE window metadata (window itself lives in index.html) */
    APPS.ie = { id: 'ie', title: 'Internet Explorer', icon: OS.LOOK.ie.icon, w: 1120, h: 760, minW: 640, minH: 400 };
})();
