/* i love studying v7 — accounts: login, register, guest, profile (stored in localStorage) */
(function () {
    'use strict';

    const ACCOUNTS_KEY = 'ils.auth.accounts';
    const SESSION_KEY = 'ils.auth.session';
    const USERNAME_RE = /^[A-Za-z0-9_.-]{3,20}$/;
    const MAX_DISPLAY = 32;
    const MIN_PASSWORD = 4;

    const $id = (id) => document.getElementById(id);

    /* ── Storage ── */
    function loadAccounts() {
        try {
            const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
            if (!Array.isArray(raw)) return [];
            return raw.filter((a) => a && typeof a.username === 'string' && typeof a.usernameLower === 'string' &&
                typeof a.displayName === 'string' && typeof a.salt === 'string' && typeof a.hash === 'string');
        } catch (_) { return []; }
    }
    function saveAccounts(list) {
        try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); return true; } catch (_) { return false; }
    }
    function loadSession() {
        try {
            const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
            if (!s || typeof s !== 'object') return null;
            if (s.guest) return { guest: true, displayName: 'Guest', avatar: '', since: s.since || Date.now() };
            if (typeof s.username === 'string') {
                const acct = loadAccounts().find((a) => a.usernameLower === s.username.toLowerCase());
                if (!acct) return null;
                return { guest: false, username: acct.username, displayName: acct.displayName, avatar: typeof acct.avatar === 'string' ? acct.avatar : '', since: s.since || Date.now() };
            }
        } catch (_) {}
        return null;
    }
    function saveSession(session) {
        try {
            if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
            else localStorage.removeItem(SESSION_KEY);
        } catch (_) {}
    }

    /* ── Hashing ── */
    function randomSalt() {
        const bytes = new Uint8Array(16);
        if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
        else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    function fallbackHash(text) {
        // Simple 64-bit-ish hash for browsers without crypto.subtle (e.g. some file:// pages).
        let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
        for (let i = 0; i < text.length; i++) {
            const c = text.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
        }
        return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
    }
    function hashPassword(password, salt, algo) {
        const text = salt + ':' + password;
        if (algo !== 'fallback' && window.crypto && crypto.subtle && crypto.subtle.digest) {
            return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then((buf) => {
                return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
            }).catch(() => ({ hash: fallbackHash(text), algo: 'fallback' }));
        }
        return Promise.resolve({ hash: fallbackHash(text), algo: 'fallback' });
    }
    function digest(password, salt, algo) {
        return hashPassword(password, salt, algo).then((res) => {
            return typeof res === 'string' ? { hash: res, algo: 'sha256' } : res;
        });
    }

    /* ── Current session ── */
    let session = loadSession();
    const listeners = [];
    function emit() {
        listeners.forEach((fn) => { try { fn(session); } catch (_) {} });
    }
    function setSession(next) {
        session = next;
        saveSession(next);
        renderAccountUI();
        emit();
    }

    /* ── Validation ── */
    function validateUsername(value, accounts, skipLower) {
        const u = String(value || '').trim();
        if (!u) return { error: 'Enter a username.' };
        if (/\s/.test(value)) return { error: 'Usernames cannot have spaces.' };
        if (u.length < 3) return { error: 'Username must be at least 3 characters.' };
        if (u.length > 20) return { error: 'Username must be 20 characters or less.' };
        if (!USERNAME_RE.test(u)) return { error: 'Username can only use letters, numbers, dot, dash and underscore.' };
        const lower = u.toLowerCase();
        if (lower !== skipLower && accounts.some((a) => a.usernameLower === lower)) {
            return { error: 'That username is already taken.' };
        }
        return { username: u, lower };
    }
    function validateDisplayName(value) {
        const d = String(value || '').trim().replace(/\s+/g, ' ');
        if (!d) return { error: 'Enter a display name.' };
        if (d.length > MAX_DISPLAY) return { error: 'Display name must be ' + MAX_DISPLAY + ' characters or less.' };
        return { displayName: d };
    }

    /* ── Gate UI ── */
    const gate = $id('authGate');
    const loginForm = $id('authLoginForm');
    const registerForm = $id('authRegisterForm');
    const loginError = $id('authLoginError');
    const registerError = $id('authRegisterError');
    const tabLogin = $id('authTabLogin');
    const tabRegister = $id('authTabRegister');

    function setTab(which) {
        const reg = which === 'register';
        tabLogin.setAttribute('aria-selected', String(!reg));
        tabRegister.setAttribute('aria-selected', String(reg));
        loginForm.classList.toggle('hidden', reg);
        registerForm.classList.toggle('hidden', !reg);
        loginError.textContent = '';
        registerError.textContent = '';
        const first = reg ? $id('regUsername') : $id('loginUsername');
        if (first && gate && !gate.classList.contains('hidden')) {
            try { first.focus(); } catch (_) {}
        }
    }
    function showGate(tab) {
        if (!gate) return;
        gate.classList.remove('hidden');
        setTab(tab || 'login');
    }
    function hideGate() {
        if (gate) gate.classList.add('hidden');
    }

    async function doLogin(e) {
        e.preventDefault();
        loginError.textContent = '';
        const username = $id('loginUsername').value;
        const password = $id('loginPassword').value;
        if (/\s/.test(username)) { loginError.textContent = 'Usernames cannot have spaces.'; return; }
        const accounts = loadAccounts();
        const acct = accounts.find((a) => a.usernameLower === username.trim().toLowerCase());
        if (!acct) { loginError.textContent = 'No account found with that username.'; return; }
        if (!password) { loginError.textContent = 'Enter your password.'; return; }
        const res = await digest(password, acct.salt, acct.algo);
        if (res.hash !== acct.hash) { loginError.textContent = 'Wrong password.'; return; }
        loginForm.reset();
        setSession({ guest: false, username: acct.username, displayName: acct.displayName, avatar: typeof acct.avatar === 'string' ? acct.avatar : '', since: Date.now() });
        hideGate();
    }

    async function doRegister(e) {
        e.preventDefault();
        registerError.textContent = '';
        const rawUsername = $id('regUsername').value;
        const rawDisplay = $id('regDisplay').value;
        const password = $id('regPassword').value;
        const confirm = $id('regPassword2').value;

        const accounts = loadAccounts();
        const uv = validateUsername(rawUsername, accounts);
        if (uv.error) { registerError.textContent = uv.error; return; }
        const dv = validateDisplayName(rawDisplay);
        if (dv.error) { registerError.textContent = dv.error; return; }
        if (password.length < MIN_PASSWORD) { registerError.textContent = 'Password must be at least ' + MIN_PASSWORD + ' characters.'; return; }
        if (password !== confirm) { registerError.textContent = 'Passwords do not match.'; return; }

        const salt = randomSalt();
        const res = await digest(password, salt, 'sha256');
        // Re-read in case another tab changed the list while hashing.
        const fresh = loadAccounts();
        const uv2 = validateUsername(rawUsername, fresh);
        if (uv2.error) { registerError.textContent = uv2.error; return; }
        const acct = {
            username: uv2.username,
            usernameLower: uv2.lower,
            displayName: dv.displayName,
            salt,
            hash: res.hash,
            algo: res.algo,
            created: Date.now()
        };
        fresh.push(acct);
        if (!saveAccounts(fresh)) { registerError.textContent = 'Could not save the account in this browser.'; return; }
        registerForm.reset();
        setSession({ guest: false, username: acct.username, displayName: acct.displayName, avatar: '', since: Date.now() });
        hideGate();
    }

    function continueAsGuest() {
        setSession({ guest: true, displayName: 'Guest', avatar: '', since: Date.now() });
        hideGate();
    }

    /* ── Topbar button + account dialog ── */
    const accountBtn = $id('accountBtn');
    const accountBtnLabel = $id('accountBtnLabel');
    const accountDialog = $id('accountDialog');
    const accountWho = $id('accountWho');
    const accountDisplay = $id('accountDisplay');
    const accountError = $id('accountError');
    const accountGuestNote = $id('accountGuestNote');
    const accountEditFields = $id('accountEditFields');
    const accountAvatar = $id('accountAvatar');
    const accountAvatarInput = $id('accountAvatarInput');
    const accountAvatarPick = $id('accountAvatarPick');
    const accountAvatarClear = $id('accountAvatarClear');
    const accountOldPassword = $id('accountOldPassword');
    const accountNewPassword = $id('accountNewPassword');
    const accountNewPassword2 = $id('accountNewPassword2');
    const accountSignInGuest = $id('accountSignInGuest');
    let pendingAvatar = '';

    function renderAccountUI() {
        const label = session ? (session.guest ? 'Guest' : session.displayName) : 'Sign in';
        if (accountBtnLabel) accountBtnLabel.textContent = label;
        if (accountBtn) accountBtn.title = session && !session.guest ? ('Signed in as @' + session.username) : label;
    }

    function renderAvatarPreview(dataUrl) {
        if (!accountAvatar) return;
        accountAvatar.textContent = '';
        if (dataUrl) {
            const img = document.createElement('img');
            img.alt = '';
            img.src = dataUrl;
            accountAvatar.appendChild(img);
        } else {
            const i = document.createElement('i');
            i.className = 'fa-solid fa-user';
            accountAvatar.appendChild(i);
        }
    }

    function openAccountDialog() {
        if (!accountDialog) return;
        accountError.textContent = '';
        if (!session) {
            showGate('login');
            return;
        }
        [accountOldPassword, accountNewPassword, accountNewPassword2].forEach((el) => { if (el) el.value = ''; });
        if (accountAvatarInput) accountAvatarInput.value = '';
        const guest = !!session.guest;
        accountWho.textContent = guest ? 'You are using a guest session.' : ('Signed in as @' + session.username);
        accountGuestNote.classList.toggle('hidden', !guest);
        accountEditFields.classList.toggle('hidden', guest);
        $id('accountSave').classList.toggle('hidden', guest);
        $id('accountSignOut').classList.toggle('hidden', guest);
        if (accountSignInGuest) accountSignInGuest.style.display = guest ? 'inline-flex' : 'none';
        pendingAvatar = guest ? '' : (session.avatar || '');
        renderAvatarPreview(pendingAvatar);
        accountDisplay.value = guest ? '' : session.displayName;
        if (typeof accountDialog.showModal === 'function') accountDialog.showModal();
        else accountDialog.setAttribute('open', '');
    }
    function closeAccountDialog() {
        if (!accountDialog) return;
        if (typeof accountDialog.close === 'function') accountDialog.close();
        else accountDialog.removeAttribute('open');
    }

    /* Resize the picked picture to a small square and store it as a data URL. */
    function readAvatarFile(file) {
        return new Promise((resolve, reject) => {
            if (!file || !/^image\//i.test(file.type || '')) { reject(new Error('Pick an image file.')); return; }
            if (file.size > 8 * 1024 * 1024) { reject(new Error('Picture is too large. Use one under 8 MB.')); return; }
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Could not read the picture.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Could not read the picture.'));
                img.onload = () => {
                    try {
                        const size = 128;
                        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
                        if (!side) { reject(new Error('Could not read the picture.')); return; }
                        const sx = ((img.naturalWidth || img.width) - side) / 2;
                        const sy = ((img.naturalHeight || img.height) - side) / 2;
                        const canvas = document.createElement('canvas');
                        canvas.width = size; canvas.height = size;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, size, size);
                        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
                        resolve(canvas.toDataURL('image/jpeg', 0.85));
                    } catch (_) { reject(new Error('Could not process the picture.')); }
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    async function saveProfile(e) {
        e.preventDefault();
        accountError.textContent = '';
        if (!session) return;
        if (session.guest) { closeAccountDialog(); showGate('login'); return; }
        const dv = validateDisplayName(accountDisplay.value);
        if (dv.error) { accountError.textContent = dv.error; return; }

        const oldPw = accountOldPassword ? accountOldPassword.value : '';
        const newPw = accountNewPassword ? accountNewPassword.value : '';
        const newPw2 = accountNewPassword2 ? accountNewPassword2.value : '';
        const wantsPasswordChange = !!(oldPw || newPw || newPw2);

        const accounts = loadAccounts();
        const acct = accounts.find((a) => a.usernameLower === session.username.toLowerCase());
        if (!acct) { accountError.textContent = 'Account not found.'; return; }

        let newSalt = null, newHash = null, newAlgo = null;
        if (wantsPasswordChange) {
            if (!oldPw) { accountError.textContent = 'Enter your current password to change it.'; return; }
            const oldRes = await digest(oldPw, acct.salt, acct.algo);
            if (oldRes.hash !== acct.hash) { accountError.textContent = 'Your current password is wrong.'; return; }
            if (newPw.length < MIN_PASSWORD) { accountError.textContent = 'New password must be at least ' + MIN_PASSWORD + ' characters.'; return; }
            if (newPw !== newPw2) { accountError.textContent = 'New passwords do not match.'; return; }
            newSalt = randomSalt();
            const res = await digest(newPw, newSalt, 'sha256');
            newHash = res.hash; newAlgo = res.algo;
        }

        acct.displayName = dv.displayName;
        acct.avatar = pendingAvatar || '';
        if (wantsPasswordChange) {
            acct.salt = newSalt; acct.hash = newHash; acct.algo = newAlgo;
        }
        if (!saveAccounts(accounts)) {
            accountError.textContent = 'Could not save the changes in this browser. The picture may be too large.';
            return;
        }
        setSession({ guest: false, username: acct.username, displayName: acct.displayName, avatar: acct.avatar, since: session.since });
        closeAccountDialog();
        if (window.OS && OS.util && OS.util.notify) OS.util.notify('Account updated', 'ok');
    }

    function signOut() {
        setSession(null);
        closeAccountDialog();
        showGate('login');
    }

    /* ── Wiring ── */
    if (tabLogin) tabLogin.addEventListener('click', () => setTab('login'));
    if (tabRegister) tabRegister.addEventListener('click', () => setTab('register'));
    if (loginForm) loginForm.addEventListener('submit', doLogin);
    if (registerForm) registerForm.addEventListener('submit', doRegister);
    const guestBtn = $id('authGuestBtn');
    if (guestBtn) guestBtn.addEventListener('click', continueAsGuest);
    if (accountBtn) accountBtn.addEventListener('click', openAccountDialog);
    const accountForm = $id('accountForm');
    if (accountForm) accountForm.addEventListener('submit', saveProfile);
    const accountClose = $id('accountClose');
    if (accountClose) accountClose.addEventListener('click', closeAccountDialog);
    const accountSignOut = $id('accountSignOut');
    if (accountSignOut) accountSignOut.addEventListener('click', signOut);
    if (accountAvatarPick && accountAvatarInput) {
        accountAvatarPick.addEventListener('click', () => accountAvatarInput.click());
        accountAvatarInput.addEventListener('change', () => {
            const file = accountAvatarInput.files && accountAvatarInput.files[0];
            if (!file) return;
            accountError.textContent = '';
            readAvatarFile(file).then((url) => {
                pendingAvatar = url;
                renderAvatarPreview(pendingAvatar);
            }).catch((err) => {
                accountInputReset();
                accountError.textContent = err && err.message ? err.message : 'Could not read the picture.';
            });
        });
    }
    function accountInputReset() { if (accountAvatarInput) accountAvatarInput.value = ''; }
    if (accountAvatarClear) {
        accountAvatarClear.addEventListener('click', () => {
            pendingAvatar = '';
            accountInputReset();
            renderAvatarPreview('');
        });
    }
    if (accountSignInGuest) {
        accountSignInGuest.addEventListener('click', () => {
            closeAccountDialog();
            showGate('login');
        });
    }

    // Keep login state in sync when another tab signs in or out.
    window.addEventListener('storage', (e) => {
        if (e.key !== SESSION_KEY && e.key !== ACCOUNTS_KEY) return;
        session = loadSession();
        renderAccountUI();
        if (session) hideGate(); else showGate('login');
        emit();
    });

    renderAccountUI();
    if (session) hideGate(); else showGate('login');

    window.OS = window.OS || {};
    window.OS.auth = {
        getUser: () => (session ? Object.assign({}, session) : null),
        isGuest: () => !!(session && session.guest),
        signOut,
        showGate,
        openAccount: openAccountDialog,
        onChange: (fn) => { if (typeof fn === 'function') listeners.push(fn); }
    };
})();
