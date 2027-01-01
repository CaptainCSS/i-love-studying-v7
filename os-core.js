/* i love studying v7 — OS core: utilities, weather, timers, system stats, clock helpers */
(function () {
    'use strict';
    const OS = window.OS = window.OS || {};
    const $id = (id) => document.getElementById(id);
    const pad2 = (n) => String(n).padStart(2, '0');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function notify(msg, type) {
        try { if (typeof showToast === 'function') { showToast(msg, type || 'info'); return; } } catch (_) {}
        try { console.log('[ils]', msg); } catch (_) {}
    }
    OS.util = { $id, pad2, clamp, escHtml, notify };

    /* ── Preferences (saved in this browser) ── */
    const PREFS_KEY = 'ils.os.prefs';
    const PREFS_DEFAULTS = { oldApps: false, muted: false };
    let prefs = loadPrefs();
    const prefFns = [];
    function loadPrefs() {
        try {
            const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
            return Object.assign({}, PREFS_DEFAULTS, (raw && typeof raw === 'object') ? raw : {});
        } catch (_) { return Object.assign({}, PREFS_DEFAULTS); }
    }
    function setPref(key, value) {
        if (!(key in PREFS_DEFAULTS)) return;
        prefs[key] = value;
        try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
        prefFns.forEach((fn) => { try { fn(key, value); } catch (_) {} });
    }
    OS.prefs = {
        get: (key) => prefs[key],
        set: setPref,
        onChange: (fn) => {
            if (typeof fn !== 'function') return () => {};
            prefFns.push(fn);
            return () => { const i = prefFns.indexOf(fn); if (i >= 0) prefFns.splice(i, 1); };
        }
    };

    /* ── Icon / color look for every shortcut ── */
    OS.LOOK = {
        ie:          { icon: 'fa-brands fa-internet-explorer', ic1: '#66c2ff', ic2: '#0a5fc0' },
        files:       { icon: 'fa-solid fa-folder',            ic1: '#ffd75e', ic2: '#d99400' },
        games:       { icon: 'fa-solid fa-gamepad',           ic1: '#7bd44b', ic2: '#237a1c' },
        proxy:       { icon: 'fa-solid fa-shield-halved',     ic1: '#63d4cc', ic2: '#0f7183' },
        links:       { icon: 'fa-solid fa-link',              ic1: '#75c8ff', ic2: '#1f5fae' },
        calculator:  { icon: 'fa-solid fa-calculator',        ic1: '#9dc2e3', ic2: '#3a6ba6' },
        notepad:     { icon: 'fa-solid fa-pen-to-square',     ic1: '#79b1df', ic2: '#28598f' },
        paint:       { icon: 'fa-solid fa-palette',           ic1: '#ffb36b', ic2: '#dd5a2c' },
        clock:       { icon: 'fa-solid fa-clock',             ic1: '#6ecaff', ic2: '#1a74c6' },
        timer:       { icon: 'fa-solid fa-stopwatch',         ic1: '#ff9a76', ic2: '#c23f2b' },
        calendar:    { icon: 'fa-solid fa-calendar-days',     ic1: '#ff8d82', ic2: '#c92c2c' },
        minesweeper: { icon: 'fa-solid fa-bomb',              ic1: '#8b96a3', ic2: '#3a4552' },
        taskmgr:     { icon: 'fa-solid fa-chart-line',        ic1: '#62e08d', ic2: '#157839' },
        cmd:         { icon: 'fa-solid fa-terminal',          ic1: '#4a505a', ic2: '#0c0f13' },
        weather:     { icon: 'fa-solid fa-cloud-sun',         ic1: '#86d7ff', ic2: '#2a87d8' },
        recycle:     { icon: 'fa-solid fa-recycle',           ic1: '#a9d8ff', ic2: '#4a86c0' },
        settings:    { icon: 'fa-solid fa-gear',              ic1: '#c3d0dd', ic2: '#4f6378' },
        wikipedia:   { icon: 'fa-brands fa-wikipedia-w',      ic1: '#ffffff', ic2: '#cfd4da', fg: '#1c2a38' },
        google:      { icon: 'fa-brands fa-google',           ic1: '#ffffff', ic2: '#d6dbe1', fg: '#2f6fd0' },
        youtube:     { icon: 'fa-brands fa-youtube',          ic1: '#ff6b6b', ic2: '#b31414' },
        reddit:      { icon: 'fa-brands fa-reddit-alien',     ic1: '#ff8f4d', ic2: '#d23f00' }
    };

    /* ── Small beep for the timer ── */
    function beep() {
        if (OS.prefs && OS.prefs.get('muted')) return;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            const ctx = beep._ctx || (beep._ctx = new AC());
            if (ctx.state === 'suspended') ctx.resume();
            [0, 0.22, 0.44].forEach((off) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = 'sine';
                o.frequency.value = 880;
                const t0 = ctx.currentTime + off;
                g.gain.setValueAtTime(0.0001, t0);
                g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
                o.connect(g);
                g.connect(ctx.destination);
                o.start(t0);
                o.stop(t0 + 0.2);
            });
        } catch (_) {}
    }
    OS.beep = beep;

    /* ── Weather ── */
    function weatherInfo(code) {
        if (code === 0) return { label: 'Clear', icon: 'fa-solid fa-sun', cls: '' };
        if (code === 1) return { label: 'Mainly clear', icon: 'fa-solid fa-sun', cls: '' };
        if (code === 2) return { label: 'Partly cloudy', icon: 'fa-solid fa-cloud-sun', cls: '' };
        if (code === 3) return { label: 'Overcast', icon: 'fa-solid fa-cloud', cls: '' };
        if (code === 45 || code === 48) return { label: 'Fog', icon: 'fa-solid fa-smog', cls: '' };
        if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: 'fa-solid fa-cloud-rain', cls: 'rain' };
        if (code >= 61 && code <= 67) return { label: code >= 65 ? 'Heavy rain' : 'Rain', icon: 'fa-solid fa-cloud-showers-heavy', cls: 'rain' };
        if (code >= 71 && code <= 77) return { label: 'Snow', icon: 'fa-solid fa-snowflake', cls: 'snow' };
        if (code >= 80 && code <= 82) return { label: 'Showers', icon: 'fa-solid fa-cloud-rain', cls: 'rain' };
        if (code >= 85 && code <= 86) return { label: 'Snow showers', icon: 'fa-solid fa-snowflake', cls: 'snow' };
        if (code >= 95) return { label: 'Thunderstorm', icon: 'fa-solid fa-cloud-bolt', cls: 'rain' };
        return { label: 'Weather', icon: 'fa-solid fa-cloud-sun', cls: '' };
    }
    OS.weatherInfo = weatherInfo;

    const Weather = OS.Weather = {
        loc: (() => {
            try {
                const s = JSON.parse(localStorage.getItem('ils.os.weatherLoc') || 'null');
                if (s && typeof s.lat === 'number' && typeof s.lon === 'number') return s;
            } catch (_) {}
            return { name: 'Redmond, WA', lat: 47.674, lon: -122.1215 };
        })(),
        data: null, error: '', loading: false, listeners: new Set(),
        on(fn) { this.listeners.add(fn); try { fn(this); } catch (_) {} return () => this.listeners.delete(fn); },
        emit() { this.listeners.forEach((fn) => { try { fn(this); } catch (_) {} }); },
        async load() {
            if (this.loading) return;
            this.loading = true; this.error = ''; this.emit();
            try {
                const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + this.loc.lat + '&longitude=' + this.loc.lon +
                    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
                    '&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=5';
                const res = await fetch(url);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const j = await res.json();
                this.data = { current: j.current, daily: j.daily };
                this.error = '';
            } catch (err) {
                this.error = 'Weather is offline right now.';
            }
            this.loading = false; this.emit();
        },
        async search(q) {
            const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=1&language=en&format=json');
            const j = await res.json();
            const r = j.results && j.results[0];
            if (!r) throw new Error('City not found');
            const label = [r.name, r.admin1 || r.country_code].filter(Boolean).join(', ');
            this.loc = { name: label, lat: r.latitude, lon: r.longitude };
            try { localStorage.setItem('ils.os.weatherLoc', JSON.stringify(this.loc)); } catch (_) {}
            await this.load();
        },
        async setCoords(lat, lon) {
            this.loc = { name: 'My location', lat, lon };
            try { localStorage.setItem('ils.os.weatherLoc', JSON.stringify(this.loc)); } catch (_) {}
            await this.load();
        }
    };

    /* ── Timer / stopwatch state (shared by app + desktop widget) ── */
    const fmtTimer = (ms) => {
        const total = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
        return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
    };
    const fmtSw = (ms, cs) => {
        const v = Math.max(0, ms);
        const h = Math.floor(v / 3600000), m = Math.floor((v % 3600000) / 60000), s = Math.floor((v % 60000) / 1000);
        let out = pad2(h) + ':' + pad2(m) + ':' + pad2(s);
        if (cs) out += '.' + pad2(Math.floor((v % 1000) / 10));
        return out;
    };
    const Timers = OS.Timers = {
        timer: { remaining: 0, duration: 0, running: false, done: false, last: 0 },
        stopwatch: { elapsed: 0, running: false, last: 0, laps: [] },
        listeners: new Set(),
        onChange(fn) { this.listeners.add(fn); try { fn(); } catch (_) {} return () => this.listeners.delete(fn); },
        emit() { this.listeners.forEach((fn) => { try { fn(); } catch (_) {} }); },
        fmtTimer, fmtSw,
        timerRemaining() { const t = this.timer; return t.running ? Math.max(0, t.remaining - (Date.now() - t.last)) : Math.max(0, t.remaining); },
        swElapsed() { const s = this.stopwatch; return s.running ? s.elapsed + (Date.now() - s.last) : s.elapsed; },
        setTimer(ms) { const t = this.timer; t.running = false; t.remaining = Math.max(0, ms); t.duration = Math.max(0, ms); t.done = false; this.emit(); },
        addTime(ms) {
            const t = this.timer;
            if (t.running) { t.remaining = this.timerRemaining() + ms; t.last = Date.now(); t.duration += ms; }
            else { t.remaining = Math.max(0, t.remaining) + ms; t.duration = t.remaining; t.done = false; }
            this.emit();
        },
        startTimer() { const t = this.timer; if (t.running || t.remaining <= 0) return; t.done = false; t.last = Date.now(); t.running = true; this.emit(); },
        pauseTimer() { const t = this.timer; if (!t.running) return; t.remaining = Math.max(0, t.remaining - (Date.now() - t.last)); t.running = false; this.emit(); },
        resetTimer() { const t = this.timer; t.running = false; t.remaining = 0; t.duration = 0; t.done = false; this.emit(); },
        startSw() { const s = this.stopwatch; if (s.running) return; s.last = Date.now(); s.running = true; this.emit(); },
        stopSw() { const s = this.stopwatch; if (!s.running) return; s.elapsed += Date.now() - s.last; s.running = false; this.emit(); },
        resetSw() { const s = this.stopwatch; s.running = false; s.elapsed = 0; s.laps = []; this.emit(); },
        lap() { const s = this.stopwatch; s.laps.push(this.swElapsed()); this.emit(); }
    };
    setInterval(() => {
        let changed = false;
        const t = Timers.timer;
        if (t.running) {
            changed = true;
            if (Timers.timerRemaining() <= 0) {
                t.remaining = 0; t.running = false; t.done = true;
                beep();
                notify('Timer finished!', 'info');
            }
        }
        if (Timers.stopwatch.running) changed = true;
        if (changed) Timers.emit();
    }, 100);

    /* ── System stats (CPU / RAM simulation, shared with Task Manager) ── */
    const BOOT = performance.now();
    const sys = OS.sys = {
        cpu: 22, mem: 48,
        cpuHist: new Array(40).fill(18),
        memHist: new Array(40).fill(45),
        uptime() { return (performance.now() - BOOT) / 1000; }
    };
    setInterval(() => {
        const target = 20 + Math.sin(Date.now() / 9000) * 12 + Math.random() * 18;
        sys.cpu = clamp(sys.cpu + (target - sys.cpu) * 0.35 + (Math.random() - 0.5) * 6, 3, 97);
        const pm = performance.memory;
        if (pm && pm.jsHeapSizeLimit && pm.usedJSHeapSize) {
            const usedMb = pm.usedJSHeapSize / 1048576;
            sys.mem = clamp(28 + usedMb * 0.9, 8, 95);
        } else {
            sys.mem = clamp(sys.mem + (52 + Math.sin(Date.now() / 13000) * 9 - sys.mem) * 0.2 + (Math.random() - 0.5) * 1.6, 18, 92);
        }
        sys.cpuHist.push(sys.cpu); sys.cpuHist.shift();
        sys.memHist.push(sys.mem); sys.memHist.shift();
        if (typeof sys.onTick === 'function') sys.onTick();
    }, 1000);

    /* ── Analog clock SVG helper ── */
    function clockSVG() {
        const cx = 50, cy = 50;
        let ticks = '', nums = '';
        for (let i = 0; i < 60; i++) {
            const a = i * 6 * Math.PI / 180;
            const big = i % 5 === 0;
            const r1 = big ? 40.5 : 43.2, r2 = 45.4;
            ticks += '<line x1="' + (cx + Math.sin(a) * r1).toFixed(2) + '" y1="' + (cy - Math.cos(a) * r1).toFixed(2) +
                '" x2="' + (cx + Math.sin(a) * r2).toFixed(2) + '" y2="' + (cy - Math.cos(a) * r2).toFixed(2) +
                '" stroke="#8ea4c8" stroke-width="' + (big ? 1.2 : 0.5) + '"/>';
        }
        for (let n = 1; n <= 12; n++) {
            const a = n * 30 * Math.PI / 180;
            const x = cx + Math.sin(a) * 34.2, y = cy - Math.cos(a) * 34.2;
            nums += '<text x="' + x.toFixed(2) + '" y="' + (y + 2.7).toFixed(2) + '" text-anchor="middle" font-size="7.4" font-weight="600" font-family="Segoe UI, Arial, sans-serif" fill="#d7e4f7">' + n + '</text>';
        }
        return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle cx="50" cy="50" r="48.4" fill="#0f1727" stroke="#3b4f74" stroke-width="2.4"/>' +
            '<circle cx="50" cy="50" r="45.6" fill="none" stroke="#2b3b5c" stroke-width="0.9"/>' +
            ticks + nums +
            '<g class="ck-hour"><line x1="50" y1="52.5" x2="50" y2="27" stroke="#eef4ff" stroke-width="4.2" stroke-linecap="round"/></g>' +
            '<g class="ck-min"><line x1="50" y1="53.5" x2="50" y2="17.5" stroke="#eef4ff" stroke-width="2.9" stroke-linecap="round"/></g>' +
            '<g class="ck-sec"><line x1="50" y1="58" x2="50" y2="13.5" stroke="#5b9dff" stroke-width="1.1" stroke-linecap="round"/></g>' +
            '<circle cx="50" cy="50" r="2.6" fill="#eef4ff"/><circle cx="50" cy="50" r="1.1" fill="#5b9dff"/>' +
            '</svg>';
    }
    function setClockHands(container, h, m, s) {
        const hour = container.querySelector('.ck-hour'), min = container.querySelector('.ck-min'), sec = container.querySelector('.ck-sec');
        if (hour) hour.setAttribute('transform', 'rotate(' + ((h % 12) * 30 + m * 0.5 + s * 0.0083).toFixed(2) + ' 50 50)');
        if (min) min.setAttribute('transform', 'rotate(' + (m * 6 + s * 0.1).toFixed(2) + ' 50 50)');
        if (sec) sec.setAttribute('transform', 'rotate(' + (s * 6).toFixed(2) + ' 50 50)');
    }
    function tzParts(date, tz) {
        try {
            const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date);
            const get = (t) => Number((parts.find((p) => p.type === t) || {}).value || 0);
            let h = get('hour'); if (h === 24) h = 0;
            return { h, m: get('minute'), s: get('second') };
        } catch (_) { return { h: date.getHours(), m: date.getMinutes(), s: date.getSeconds() }; }
    }
    OS.clockSVG = clockSVG;
    OS.setClockHands = setClockHands;
    OS.tzParts = tzParts;

    /* ── Round gauge SVG (CPU / RAM widgets) ── */
    function gaugeSVG(label, color) {
        return '<svg viewBox="0 0 80 80" aria-hidden="true">' +
            '<circle cx="40" cy="40" r="35" fill="#f4f7fa" stroke="#2f4459" stroke-width="2.4"/>' +
            '<circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="0.8"/>' +
            '<circle cx="40" cy="40" r="29" fill="none" stroke="rgba(30,50,70,.14)" stroke-width="7"/>' +
            '<circle class="g-arc" cx="40" cy="40" r="29" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round" transform="rotate(-90 40 40)" stroke-dasharray="0 190"/>' +
            '<text class="g-val" x="40" y="42" text-anchor="middle" font-size="16" font-weight="700" font-family="Segoe UI, Arial, sans-serif" fill="#1c2c3c">0%</text>' +
            '<text x="40" y="54" text-anchor="middle" font-size="8.5" font-weight="700" font-family="Segoe UI, Arial, sans-serif" fill="#5a7086">' + label + '</text>' +
            '</svg>';
    }
    OS.gaugeSVG = gaugeSVG;
    OS.GAUGE_C = 2 * Math.PI * 29;

    /* ── Line graph helper (canvas) ── */
    OS.drawSparkline = function (canvas, data) {
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.clientWidth || 140, h = canvas.clientHeight || 44;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const n = data.length;
        const pts = data.map((v, i) => [i / (n - 1) * w, h - (clamp(v, 0, 100) / 100) * (h - 4) - 2]);
        ctx.beginPath();
        pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
        ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(160,215,255,.34)'); grad.addColorStop(1, 'rgba(160,215,255,0)');
        ctx.fillStyle = grad; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1;
        [0.25, 0.5, 0.75].forEach((f) => { ctx.beginPath(); ctx.moveTo(0, h * f + .5); ctx.lineTo(w, h * f + .5); ctx.stroke(); });
    };
    OS.drawTaskGraph = function (canvas, data) {
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.clientWidth || 240, h = canvas.clientHeight || 60;
        if (!w || !h) return;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#0a1b0a'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(70,190,90,.35)'; ctx.lineWidth = 1;
        for (let i = 1; i < 10; i++) {
            const x = Math.round(w * i / 10) + .5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            const y = Math.round(h * i / 10) + .5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.strokeStyle = '#5dff6a'; ctx.lineWidth = 1.4; ctx.beginPath();
        const n = data.length;
        data.forEach((v, i) => {
            const x = i / (n - 1) * w;
            const y = h - (clamp(v, 0, 100) / 100) * (h - 3) - 1;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
    };
})();
