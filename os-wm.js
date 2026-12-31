/* i love studying v7 — OS window manager */
(function () {
    'use strict';
    const OS = window.OS;
    const { $id, clamp, escHtml, notify } = OS.util;
    const layer = $id('osWindows');
    const wins = new Map();
    let activeId = null, zTop = 20, cascade = 0, inited = false;
    const changeFns = [];

    const SVG_MIN = '<svg viewBox="0 0 10 10"><path d="M1 7.5h8" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>';
    const SVG_MAX = '<svg viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    const SVG_RESTORE = '<svg viewBox="0 0 10 10"><rect x="1" y="3" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 1h6v6" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
    const SVG_CLOSE = '<svg viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>';
    const capBtn = (act, svg, title, close) =>
        '<button class="os-cbtn' + (close ? ' os-close' : '') + '" type="button" data-win-action="' + act + '" title="' + title + '" aria-label="' + title + '">' + svg + '</button>';
    const captionBtnsHtml = () => capBtn('min', SVG_MIN, 'Minimize') + capBtn('max', SVG_MAX, 'Maximize') + capBtn('close', SVG_CLOSE, 'Close', true);
    const resizeHandlesHtml = () => ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']
        .map((d) => '<div class="os-resize r-' + d + '" data-resize="' + d + '"></div>').join('');

    const area = () => ({ w: layer ? layer.clientWidth : 0, h: layer ? layer.clientHeight : 0 });
    function emitChange() { changeFns.forEach((fn) => { try { fn(); } catch (_) {} }); }
    function getRect(w) { return { left: w.el.offsetLeft, top: w.el.offsetTop, width: w.el.offsetWidth, height: w.el.offsetHeight }; }
    function setRect(w, r) {
        w.el.style.left = Math.round(r.left) + 'px';
        w.el.style.top = Math.round(r.top) + 'px';
        w.el.style.width = Math.round(r.width) + 'px';
        w.el.style.height = Math.round(r.height) + 'px';
    }

    function syncMaxBtn(w) {
        if (!w.btnMax) return;
        const on = w.maximized;
        w.btnMax.innerHTML = on ? SVG_RESTORE : SVG_MAX;
        w.btnMax.title = on ? 'Restore Down' : 'Maximize';
        w.btnMax.setAttribute('aria-label', on ? 'Restore Down' : 'Maximize');
    }

    function registerWin(id, app, el) {
        if (!el.querySelector('.os-resize')) el.insertAdjacentHTML('beforeend', resizeHandlesHtml());
        const w = {
            id, app, el, closed: false, minimized: false, maximized: false, prevRect: null,
            cleanup: [], placed: false, title: app.title,
            content: el.querySelector('.os-content'),
            titleEl: el.querySelector('.os-win-title'),
            btnMax: el.querySelector('[data-win-action="max"]')
        };
        wins.set(id, w);
        bindWin(w);
        return w;
    }

    function bindWin(w) {
        const el = w.el;
        el.addEventListener('pointerdown', () => { if (!w.closed && activeId !== w.id) focusWin(w.id); }, true);
        const cap = el.querySelector('.os-caption');
        if (cap) {
            cap.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button')) startDrag(w, e); });
            cap.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) toggleMax(w.id); });
        }
        el.querySelectorAll('[data-win-action]').forEach((b) => {
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                const act = b.dataset.winAction;
                if (act === 'min') minimizeWin(w.id);
                else if (act === 'max') toggleMax(w.id);
                else if (act === 'close') closeWin(w.id);
            });
        });
        el.querySelectorAll('.os-resize').forEach((h) => {
            h.addEventListener('pointerdown', (e) => { if (e.button === 0) startResize(w, e); });
        });
    }

    function focusWin(id) {
        if (id === null || id === undefined) id = null;
        else {
            const w = wins.get(id);
            if (!w || w.closed) id = null;
        }
        activeId = id;
        wins.forEach((w, k) => {
            w.el.classList.toggle('active', k === activeId && !w.closed && !w.minimized);
        });
        if (id) {
            const w = wins.get(id);
            if (w.minimized) { w.minimized = false; w.el.classList.remove('minimized'); }
            w.el.style.zIndex = String(++zTop);
        }
        emitChange();
    }

    function focusTop() {
        let best = null, bz = -1;
        wins.forEach((w) => {
            if (w.closed || w.minimized) return;
            const z = parseInt(w.el.style.zIndex || '0', 10);
            if (z >= bz) { bz = z; best = w; }
        });
        focusWin(best ? best.id : null);
    }

    function applyInitialGeometry(w) {
        const a = area();
        if (!a.w || !a.h) return;
        const app = w.app;
        if (a.w <= 760) {
            w.maximized = true;
            w.el.classList.add('maximized');
            syncMaxBtn(w);
            w.el.style.zIndex = String(++zTop);
            return;
        }
        let width, height, left, top;
        if (w.id === 'ie') {
            width = clamp(a.w - 180, 720, 1180);
            height = clamp(a.h - 60, 460, 800);
            left = Math.round((a.w - width) / 2 - Math.min(70, a.w * 0.04));
            top = Math.round(Math.max(10, (a.h - height) / 2 - 12));
        } else {
            width = Math.min(app.w || 520, a.w - 24);
            height = Math.min(app.h || 420, a.h - 24);
            const step = cascade % 7; cascade++;
            left = Math.round((a.w - width) / 2 + step * 28 - 70);
            top = Math.round(Math.max(10, (a.h - height) / 2 - 36 + step * 24));
        }
        left = clamp(left, 6, Math.max(6, a.w - width - 6));
        top = clamp(top, 6, Math.max(6, a.h - height - 6));
        setRect(w, { left, top, width, height });
        w.el.style.zIndex = String(++zTop);
    }

    function buildWindowEl(app) {
        const el = document.createElement('section');
        el.className = 'os-window hidden';
        el.id = 'win-' + app.id;
        el.dataset.app = app.id;
        el.innerHTML =
            '<div class="os-caption"><span class="os-win-icon" aria-hidden="true"><i class="' + app.icon + '"></i></span>' +
            '<span class="os-win-title">' + escHtml(app.title) + '</span></div>' +
            '<div class="os-caption-btns">' + captionBtnsHtml() + '</div>' +
            '<div class="os-content"></div>' + resizeHandlesHtml();
        layer.appendChild(el);
        return el;
    }

    function apiFor(w) {
        return {
            id: w.id,
            el: w.el,
            content: w.content,
            close() { closeWin(w.id); },
            focus() { focusWin(w.id); },
            setTitle(t) { w.title = String(t || w.app.title); if (w.titleEl) w.titleEl.textContent = w.title; emitChange(); },
            onClose(fn) { if (typeof fn === 'function') w.cleanup.push(fn); },
            isActive() { return activeId === w.id; }
        };
    }

    function openWin(id) {
        const app = OS.APPS && OS.APPS[id];
        if (!app) return null;
        if (id === 'ie') return openIE();
        let w = wins.get(id);
        if (!w) {
            const el = buildWindowEl(app);
            w = registerWin(id, app, el);
            try {
                if (typeof app.build === 'function') app.build(w.content, apiFor(w));
            } catch (err) {
                console.error('App failed to start:', id, err);
                w.content.innerHTML = '<div style="padding:20px">This app could not start.</div>';
            }
        }
        w.closed = false; w.minimized = false;
        w.el.classList.remove('hidden', 'minimized');
        if (!w.placed) { w.placed = true; applyInitialGeometry(w); }
        focusWin(id);
        return w;
    }

    function openIE(tab) {
        const w = wins.get('ie');
        if (!w) return null;
        w.closed = false; w.minimized = false;
        w.el.classList.remove('hidden', 'minimized');
        if (!w.placed) { w.placed = true; applyInitialGeometry(w); }
        if (tab) {
            try {
                if (typeof activateTab === 'function') activateTab(tab);
                else if (window.ILSProxy && typeof window.ILSProxy.openTab === 'function') window.ILSProxy.openTab(tab);
            } catch (_) {}
        }
        focusWin('ie');
        return w;
    }

    function closeWin(id) {
        const w = wins.get(id);
        if (!w || w.closed) return;
        w.cleanup.forEach((fn) => { try { fn(); } catch (_) {} });
        w.cleanup = [];
        if (id === 'ie') {
            w.closed = true; w.minimized = false;
            w.el.classList.add('hidden');
            w.el.classList.remove('active', 'minimized');
        } else {
            w.el.remove();
            wins.delete(id);
        }
        if (activeId === id) { activeId = null; focusTop(); }
        else emitChange();
    }

    function minimizeWin(id) {
        const w = wins.get(id);
        if (!w || w.closed || w.minimized) return;
        w.minimized = true;
        w.el.classList.add('minimized');
        w.el.classList.remove('active');
        if (activeId === id) { activeId = null; focusTop(); }
        else emitChange();
    }

    function restoreWin(id) {
        const w = wins.get(id);
        if (!w || w.closed) return;
        w.minimized = false;
        w.el.classList.remove('minimized');
        focusWin(id);
    }

    function toggleMax(id) {
        const w = wins.get(id);
        if (!w || w.closed) return;
        if (w.maximized) {
            w.maximized = false;
            w.el.classList.remove('maximized');
            if (w.prevRect) setRect(w, w.prevRect);
            syncMaxBtn(w);
        } else {
            const a = area();
            if (!a.w) return;
            w.prevRect = getRect(w);
            w.maximized = true;
            w.el.classList.add('maximized');
            syncMaxBtn(w);
        }
        focusWin(id);
    }

    function startDrag(w, e) {
        if (e.button !== 0) return;
        e.preventDefault();
        const a = area();
        let startX = e.clientX, startY = e.clientY, r;
        if (w.maximized) {
            const layerRect = layer.getBoundingClientRect();
            const elRect = w.el.getBoundingClientRect();
            const ratio = elRect.width ? (e.clientX - elRect.left) / elRect.width : 0.5;
            const pr = w.prevRect || { width: Math.min(w.app.w || 640, a.w), height: Math.min(w.app.h || 460, a.h) };
            w.maximized = false;
            w.el.classList.remove('maximized');
            syncMaxBtn(w);
            r = { width: pr.width, height: pr.height, left: Math.round(e.clientX - layerRect.left - pr.width * ratio), top: Math.round(e.clientY - layerRect.top - 14) };
            setRect(w, r);
            startX = e.clientX; startY = e.clientY;
        } else {
            r = getRect(w);
        }
        w.el.classList.add('dragging');
        const move = (ev) => {
            const dx = ev.clientX - startX, dy = ev.clientY - startY;
            const left = clamp(r.left + dx, -(r.width - 100), a.w - 80);
            const top = clamp(r.top + dy, 0, Math.max(0, a.h - 30));
            w.el.style.left = Math.round(left) + 'px';
            w.el.style.top = Math.round(top) + 'px';
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            w.el.classList.remove('dragging');
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }

    function startResize(w, e) {
        if (w.maximized || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const dir = e.currentTarget.dataset.resize || '';
        const r = getRect(w);
        const a = area();
        const minW = w.app.minW || 280, minH = w.app.minH || 160;
        const startX = e.clientX, startY = e.clientY;
        w.el.classList.add('resizing');
        const move = (ev) => {
            const dx = ev.clientX - startX, dy = ev.clientY - startY;
            let left = r.left, top = r.top, width = r.width, height = r.height;
            if (dir.includes('e')) width = clamp(r.width + dx, minW, Math.max(minW, a.w - r.left));
            if (dir.includes('s')) height = clamp(r.height + dy, minH, Math.max(minH, a.h - r.top));
            if (dir.includes('w')) {
                const nw = clamp(r.width - dx, minW, Math.max(minW, r.left + r.width));
                left = r.left + r.width - nw; width = nw;
            }
            if (dir.includes('n')) {
                const nh = clamp(r.height - dy, minH, Math.max(minH, r.top + r.height));
                top = r.top + r.height - nh; height = nh;
            }
            top = Math.max(0, top);
            w.el.style.left = Math.round(left) + 'px';
            w.el.style.top = Math.round(top) + 'px';
            w.el.style.width = Math.round(width) + 'px';
            w.el.style.height = Math.round(height) + 'px';
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            w.el.classList.remove('resizing');
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }

    function closeAll() {
        [...wins.keys()].forEach((id) => closeWin(id));
    }
    function titleOf(w) {
        if (w.id === 'ie') return (w.titleEl && w.titleEl.textContent) || w.title || 'Internet Explorer';
        return w.title || w.app.title;
    }
    function initWM() {
        if (inited) return;
        inited = true;
        const ieEl = $id('win-ie');
        if (ieEl) {
            ieEl.classList.add('hidden');
            const w = registerWin('ie', OS.APPS.ie, ieEl);
            w.closed = true;
            w.title = 'i love studying — Internet Explorer';
        }
        window.addEventListener('resize', () => {
            const a = area();
            if (!a.w) return;
            wins.forEach((w) => {
                if (w.closed || w.maximized) return;
                const r = getRect(w);
                if (!r.width) return;
                const width = Math.min(r.width, Math.max(260, a.w - 12));
                const height = Math.min(r.height, Math.max(140, a.h - 12));
                const left = clamp(r.left, -(width - 90), Math.max(6, a.w - width - 6));
                const top = clamp(r.top, 0, Math.max(0, a.h - height - 6));
                setRect(w, { left, top, width, height });
            });
        });
    }

    OS.WM = {
        wins,
        init: initWM,
        open: openWin,
        openIE,
        close: closeWin,
        closeAll,
        minimize: minimizeWin,
        restore: restoreWin,
        toggleMax,
        focus: focusWin,
        titleOf,
        isOpen(id) { const w = wins.get(id); return !!(w && !w.closed); },
        listOpen() { return [...wins.values()].filter((w) => !w.closed); },
        get activeId() { return activeId; },
        onChange(fn) {
            if (typeof fn !== 'function') return () => {};
            changeFns.push(fn);
            return () => { const i = changeFns.indexOf(fn); if (i >= 0) changeFns.splice(i, 1); };
        },
        emitChange
    };
})();
