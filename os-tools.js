/* i love studying — Tools tab: shows the built-in tools in a clean dialog.
   Also provides a small window-manager bridge so the old apps still work. */
(function () {
    'use strict';
    const OS = window.OS = window.OS || {};
    const APPS = OS.APPS || {};

    const TOOL_LIST = [
        'calculator', 'notepad', 'paint', 'clock', 'timer', 'calendar',
        'minesweeper', 'taskmgr', 'cmd', 'weather', 'recycle', 'settings'
    ];
    const DESCRIPTIONS = {
        calculator: 'Basic math and memory keys',
        notepad: 'Notes saved in this browser',
        paint: 'Draw and save a picture',
        clock: 'Local and world clocks',
        timer: 'Timer and stopwatch',
        calendar: 'Month view',
        minesweeper: 'Classic puzzle game',
        taskmgr: 'Open tools and system stats',
        cmd: 'Small command line',
        weather: 'Forecast and city search',
        recycle: 'Deleted items',
        settings: 'Account and preferences'
    };

    const grid = document.getElementById('toolGrid');
    const overlay = document.getElementById('toolOverlay');
    const modal = document.getElementById('toolModal');
    const titleEl = document.getElementById('toolModalTitle');
    const iconEl = document.getElementById('toolModalIcon');
    const bodyEl = document.getElementById('toolModalBody');
    const closeBtn = document.getElementById('toolModalClose');

    let current = null;
    const changeFns = [];
    function emitChange() { changeFns.forEach((fn) => { try { fn(); } catch (_) {} }); }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function renderGrid() {
        if (!grid) return;
        grid.innerHTML = TOOL_LIST.filter((id) => APPS[id]).map((id) => {
            const app = APPS[id];
            const look = (OS.LOOK && OS.LOOK[id]) || {};
            const ic1 = look.ic1 || '#6ea8ff';
            const ic2 = look.ic2 || '#1d4ed8';
            const icon = app.icon || look.icon || 'fa-solid fa-wrench';
            return `<button class="tool-card" type="button" data-tool="${esc(id)}">
                <span class="tool-card-ic" style="--ic1:${esc(ic1)};--ic2:${esc(ic2)}"><i class="${esc(icon)}" aria-hidden="true"></i></span>
                <span class="tool-card-text">
                    <span class="tool-card-name">${esc(app.title)}</span>
                    <span class="tool-card-desc">${esc(DESCRIPTIONS[id] || '')}</span>
                </span>
            </button>`;
        }).join('');
    }

    function closeTool() {
        if (!current) return;
        const w = current;
        current = null;
        w.cleanup.forEach((fn) => { try { fn(); } catch (_) {} });
        w.cleanup = [];
        if (overlay) overlay.classList.add('hidden');
        if (bodyEl) bodyEl.innerHTML = '';
        emitChange();
    }

    function openTool(id) {
        const app = APPS[id];
        if (!app || typeof app.build !== 'function') return;
        if (current && current.id === id) return;
        closeTool();
        if (!overlay || !bodyEl) return;

        if (modal) modal.dataset.tool = id;
        if (titleEl) titleEl.textContent = app.title;
        if (iconEl) iconEl.innerHTML = `<i class="${esc(app.icon || 'fa-solid fa-wrench')}" aria-hidden="true"></i>`;

        const root = document.createElement('div');
        root.className = 'tool-root';
        bodyEl.appendChild(root);

        const w = { id, app, root, cleanup: [] };
        const api = {
            id,
            el: root,
            content: root,
            close() { if (current && current.id === id) closeTool(); },
            focus() {},
            isActive() { return !!(current && current.id === id); },
            setTitle(t) { if (current && current.id === id && titleEl) titleEl.textContent = String(t || app.title); },
            onClose(fn) { if (typeof fn === 'function') w.cleanup.push(fn); }
        };
        current = w;
        overlay.classList.remove('hidden');
        overlay.hidden = false;
        emitChange();

        try {
            app.build(root, api);
        } catch (err) {
            console.error('Tool failed to start:', id, err);
            root.innerHTML = '<p class="tool-error">This tool could not start.</p>';
        }
    }

    /* Small bridge used by the old apps (OS.WM) */
    function mapTab(tab) {
        const map = { ie: 'home', internet: 'home', home: 'home', browser: 'proxy', games: 'games', proxy: 'proxy', links: 'links', tools: 'tools' };
        return map[tab] || tab || 'home';
    }
    const WM = {
        open(id) {
            if (id === 'ie') { WM.openIE('home'); return null; }
            openTool(id);
            return current;
        },
        openIE(tab) {
            closeTool();
            try {
                if (typeof window.activateTab === 'function') window.activateTab(mapTab(tab));
            } catch (_) {}
            return null;
        },
        close(id) { if (current && current.id === id) closeTool(); },
        closeAll() { closeTool(); },
        minimize() {},
        restore(id) { openTool(id); },
        toggleMax() {},
        focus() {},
        isOpen(id) { return !!(current && current.id === id); },
        listOpen() {
            return current ? [{ id: current.id, title: current.app.title, app: current.app }] : [];
        },
        titleOf(w) { return (w && (w.title || (w.app && w.app.title))) || ''; },
        get activeId() { return current ? current.id : null; },
        onChange(fn) {
            if (typeof fn !== 'function') return () => {};
            changeFns.push(fn);
            return () => { const i = changeFns.indexOf(fn); if (i >= 0) changeFns.splice(i, 1); };
        },
        emitChange
    };
    OS.WM = WM;

    OS.tools = {
        open: openTool,
        close: closeTool,
        refresh: renderGrid,
        list: TOOL_LIST.slice()
    };

    /* Wiring */
    if (grid) {
        grid.addEventListener('click', (e) => {
            const card = e.target.closest('[data-tool]');
            if (card) openTool(card.dataset.tool);
        });
    }
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-open-tool]');
        if (btn) {
            e.preventDefault();
            try { if (typeof window.activateTab === 'function') window.activateTab('tools'); } catch (_) {}
            openTool(btn.dataset.openTool);
            return;
        }
        // Leaving the Tools tab closes the open tool.
        const nav = e.target.closest('[data-nav]');
        if (nav && nav.dataset.nav !== 'tools' && current) closeTool();
    });
    if (closeBtn) closeBtn.addEventListener('click', closeTool);
    if (overlay) {
        overlay.addEventListener('pointerdown', (e) => {
            if (e.target === overlay) closeTool();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !current) return;
        const t = e.target;
        if (t && t.closest && t.closest('input, textarea, select')) return;
        closeTool();
    });

    renderGrid();
})();
