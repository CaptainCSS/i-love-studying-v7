/* i love studying v7 — accounts: Firebase Auth (username + password) and Realtime Database profile */
(function () {
    'use strict';

    const SESSION_KEY = 'ils.auth.session';       // guest marker only
    const USERNAME_RE = /^[A-Za-z0-9_.-]{3,20}$/;
    const MAX_DISPLAY = 32;
    const MIN_PASSWORD = 6;                        // Firebase Auth minimum
    const EMAIL_DOMAIN = 'ils-account.invalid';    // usernames become <name>@ils-account.invalid
    const TEST_KEY = 'ils.auth.test';              // hardcoded test account marker
    const TEST_USER = 'user';
    const TEST_PASSWORD = 'admin';

    const FIREBASE_CONFIG = {
        apiKey: 'AIzaSyCemZ5VmLvK3xVChHB42D-PEtFnUKkBnA4',
        authDomain: 'i-love-studying.firebaseapp.com',
        projectId: 'i-love-studying',
        storageBucket: 'i-love-studying.firebasestorage.app',
        messagingSenderId: '751461658923',
        appId: '1:751461658923:web:d7f91fc9dfd4ca6541d56e',
        databaseURL: 'https://i-love-studying-default-rtdb.firebaseio.com'
    };

    const $id = (id) => document.getElementById(id);

    /* ── Firebase init ── */
    let auth = null, db = null, fbReady = false;
    try {
        if (window.firebase && firebase.initializeApp && firebase.auth && firebase.database) {
            if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
            auth = firebase.auth();
            db = firebase.database();
            fbReady = true;
        }
    } catch (_) { fbReady = false; }

    function emailFor(username) { return String(username).trim().toLowerCase() + '@' + EMAIL_DOMAIN; }

    /* ── Guest marker (localStorage) ── */
    function loadGuest() {
        try {
            const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
            return !!(s && s.guest);
        } catch (_) { return false; }
    }
    function saveGuest(on) {
        try {
            if (on) localStorage.setItem(SESSION_KEY, JSON.stringify({ guest: true, since: Date.now() }));
            else localStorage.removeItem(SESSION_KEY);
        } catch (_) {}
    }

    /* ── Hardcoded test account (localStorage) ── */
    function loadTest() {
        try { return localStorage.getItem(TEST_KEY) === '1'; } catch (_) { return false; }
    }
    function saveTest(on) {
        try {
            if (on) localStorage.setItem(TEST_KEY, '1');
            else localStorage.removeItem(TEST_KEY);
        } catch (_) {}
    }
    function testSession() {
        return { guest: false, test: true, uid: 'test-user', username: TEST_USER, displayName: 'Test User', avatar: '', since: Date.now() };
    }

    /* ── Error text ── */
    function fbErrorText(err) {
        const code = err && err.code ? String(err.code) : '';
        switch (code) {
            case 'auth/email-already-in-use': return 'That username is already taken.';
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
            case 'auth/invalid-login-credentials': return 'Wrong username or password.';
            case 'auth/invalid-email': return 'That username cannot be used.';
            case 'auth/weak-password': return 'Password is too weak. Use at least ' + MIN_PASSWORD + ' characters.';
            case 'auth/too-many-requests': return 'Too many tries. Wait a minute and try again.';
            case 'auth/network-request-failed': return 'Cannot reach the account service. Check your internet connection.';
            case 'auth/user-disabled': return 'This account is disabled.';
            case 'auth/requires-recent-login': return 'Log out, log in again, then change your password.';
            case 'permission-denied': return 'The account service refused the request. Try again.';
            default: return 'Something went wrong. Try again.';
        }
    }

    /* ── Current session ── */
    let session = null;
    const listeners = [];
    function emit() {
        listeners.forEach((fn) => { try { fn(session); } catch (_) {} });
    }
    function setSession(next) {
        session = next;
        renderAccountUI();
        emit();
    }

    /* ── Validation ── */
    function validateUsername(value) {
        const raw = String(value || '');
        const u = raw.trim();
        if (!u) return { error: 'Enter a username.' };
        if (/\s/.test(raw)) return { error: 'Usernames cannot have spaces.' };
        if (u.length < 3) return { error: 'Username must be at least 3 characters.' };
        if (u.length > 20) return { error: 'Username must be 20 characters or less.' };
        if (!USERNAME_RE.test(u)) return { error: 'Username can only use letters, numbers, dot, dash and underscore.' };
        return { username: u, lower: u.toLowerCase() };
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
        if (tabLogin) tabLogin.setAttribute('aria-selected', String(!reg));
        if (tabRegister) tabRegister.setAttribute('aria-selected', String(reg));
        if (loginForm) loginForm.classList.toggle('hidden', reg);
        if (registerForm) registerForm.classList.toggle('hidden', !reg);
        if (loginError) loginError.textContent = '';
        if (registerError) registerError.textContent = '';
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

    /* ── Profile in Realtime Database: users/{uid} = { username, displayName, avatar } ── */
    function profileRef(uid) { return db.ref('users/' + uid); }

    async function loadProfile(user) {
        const fallbackName = (user.email || '').split('@')[0] || 'User';
        let data = null;
        try {
            const snap = await profileRef(user.uid).once('value');
            data = snap.val();
        } catch (_) { data = null; }
        if (data && typeof data !== 'object') data = null;
        if (!data) {
            data = { username: fallbackName, displayName: fallbackName, avatar: '' };
            try { await profileRef(user.uid).set(data); } catch (_) {}
        }
        return {
            guest: false,
            uid: user.uid,
            username: typeof data.username === 'string' && data.username ? data.username : fallbackName,
            displayName: typeof data.displayName === 'string' && data.displayName ? data.displayName : fallbackName,
            avatar: typeof data.avatar === 'string' ? data.avatar : '',
            since: Date.now()
        };
    }

    let authBusy = false;
    let registering = false;
    async function handleAuthUser(user) {
        if (user && registering) return; // doRegister writes the profile itself
        if (user) {
            const profile = await loadProfile(user);
            saveGuest(false);
            setSession(profile);
            hideGate();
        } else if (loadTest()) {
            setSession(testSession());
            hideGate();
        } else if (loadGuest()) {
            setSession({ guest: true, displayName: 'Guest', avatar: '', since: Date.now() });
            hideGate();
        } else {
            setSession(null);
            showGate('login');
        }
    }

    function setBusy(on) {
        authBusy = on;
        ['authLoginBtn', 'authRegisterBtn'].forEach((id) => {
            const b = $id(id);
            if (b) b.disabled = on;
        });
    }

    async function doLogin(e) {
        e.preventDefault();
        if (authBusy) return;
        loginError.textContent = '';
        const username = $id('loginUsername').value;
        const password = $id('loginPassword').value;
        if (/\s/.test(username)) { loginError.textContent = 'Usernames cannot have spaces.'; return; }
        const uv = validateUsername(username);
        if (uv.error) { loginError.textContent = uv.error; return; }
        if (!password) { loginError.textContent = 'Enter your password.'; return; }
        if (uv.lower === TEST_USER && password === TEST_PASSWORD) {
            saveGuest(false);
            saveTest(true);
            setSession(testSession());
            loginForm.reset();
            hideGate();
            return;
        }
        if (!fbReady) { loginError.textContent = 'Cannot reach the account service. Check your internet connection and reload.'; return; }
        setBusy(true);
        try {
            saveGuest(false);
            await auth.signInWithEmailAndPassword(emailFor(uv.username), password);
            loginForm.reset();
        } catch (err) {
            loginError.textContent = fbErrorText(err);
        } finally {
            setBusy(false);
        }
    }

    async function doRegister(e) {
        e.preventDefault();
        if (authBusy) return;
        registerError.textContent = '';
        const rawUsername = $id('regUsername').value;
        const rawDisplay = $id('regDisplay').value;
        const password = $id('regPassword').value;
        const confirm = $id('regPassword2').value;

        const uv = validateUsername(rawUsername);
        if (uv.error) { registerError.textContent = uv.error; return; }
        const dv = validateDisplayName(rawDisplay);
        if (dv.error) { registerError.textContent = dv.error; return; }
        if (password.length < MIN_PASSWORD) { registerError.textContent = 'Password must be at least ' + MIN_PASSWORD + ' characters.'; return; }
        if (password !== confirm) { registerError.textContent = 'Passwords do not match.'; return; }
        if (!fbReady) { registerError.textContent = 'Cannot reach the account service. Check your internet connection and reload.'; return; }

        setBusy(true);
        registering = true;
        try {
            saveGuest(false);
            const cred = await auth.createUserWithEmailAndPassword(emailFor(uv.username), password);
            const user = cred.user;
            try { await user.updateProfile({ displayName: dv.displayName }); } catch (_) {}
            await profileRef(user.uid).set({
                username: uv.username,
                displayName: dv.displayName,
                avatar: ''
            });
            registerForm.reset();
            setSession({
                guest: false,
                uid: user.uid,
                username: uv.username,
                displayName: dv.displayName,
                avatar: '',
                since: Date.now()
            });
            hideGate();
        } catch (err) {
            registerError.textContent = fbErrorText(err);
        } finally {
            registering = false;
            setBusy(false);
        }
    }

    function continueAsGuest() {
        saveGuest(true);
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
    const formHome = accountDialog; // the account dialog is the form's home spot
    let pendingAvatar = '';
    let profileBusy = false;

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

    /* Fill the account form with the current session. The form is shared by
       the account dialog and the Settings app window. */
    function fillAccountForm() {
        if (!accountForm) return;
        accountError.textContent = '';
        if (!session) {
            accountWho.textContent = 'You are not signed in.';
            accountGuestNote.classList.add('hidden');
            accountEditFields.classList.add('hidden');
            $id('accountSave').classList.add('hidden');
            $id('accountSignOut').classList.add('hidden');
            if (accountSignInGuest) accountSignInGuest.style.display = 'none';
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
    }

    /* Move the account form into a container (the Settings window). Returns
       refresh and detach helpers, or null when the form is missing. */
    function attachAccountForm(container) {
        if (!accountForm || !container) return null;
        container.appendChild(accountForm);
        fillAccountForm();
        return {
            refresh: fillAccountForm,
            detach() { if (formHome && accountForm.parentNode !== formHome) formHome.appendChild(accountForm); }
        };
    }

    function openAccountDialog() {
        if (!accountDialog) return;
        if (!session) {
            showGate('login');
            return;
        }
        // If Settings is open, the form lives in that window. Show it instead.
        if (window.OS && window.OS.WM && typeof window.OS.WM.isOpen === 'function' && window.OS.WM.isOpen('settings')) {
            window.OS.WM.restore('settings');
            return;
        }
        if (accountForm && formHome && accountForm.parentNode !== formHome) formHome.appendChild(accountForm);
        fillAccountForm();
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
        if (profileBusy) return;
        accountError.textContent = '';
        if (!session) return;
        if (session.guest) { closeAccountDialog(); showGate('login'); return; }
        const dv = validateDisplayName(accountDisplay.value);
        if (dv.error) { accountError.textContent = dv.error; return; }

        const oldPw = accountOldPassword ? accountOldPassword.value : '';
        const newPw = accountNewPassword ? accountNewPassword.value : '';
        const newPw2 = accountNewPassword2 ? accountNewPassword2.value : '';
        const wantsPasswordChange = !!(oldPw || newPw || newPw2);

        if (session.test) {
            if (wantsPasswordChange) { accountError.textContent = 'Password change is not available for the test account.'; return; }
            setSession(Object.assign({}, session, { displayName: dv.displayName, avatar: pendingAvatar || '' }));
            closeAccountDialog();
            if (window.OS && OS.util && OS.util.notify) OS.util.notify('Account updated', 'ok');
            return;
        }

        if (wantsPasswordChange) {
            if (!oldPw) { accountError.textContent = 'Enter your current password to change it.'; return; }
            if (newPw.length < MIN_PASSWORD) { accountError.textContent = 'New password must be at least ' + MIN_PASSWORD + ' characters.'; return; }
            if (newPw !== newPw2) { accountError.textContent = 'New passwords do not match.'; return; }
        }
        if (!fbReady || !auth.currentUser) {
            accountError.textContent = 'Cannot reach the account service. Check your internet connection.';
            return;
        }

        profileBusy = true;
        const saveBtn = $id('accountSave');
        if (saveBtn) saveBtn.disabled = true;
        try {
            const user = auth.currentUser;
            if (wantsPasswordChange) {
                const cred = firebase.auth.EmailAuthProvider.credential(user.email, oldPw);
                try {
                    await user.reauthenticateWithCredential(cred);
                } catch (err) {
                    const code = err && err.code ? err.code : '';
                    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials') {
                        accountError.textContent = 'Your current password is wrong.';
                    } else {
                        accountError.textContent = fbErrorText(err);
                    }
                    return;
                }
                try {
                    await user.updatePassword(newPw);
                } catch (err) {
                    accountError.textContent = fbErrorText(err);
                    return;
                }
            }
            await profileRef(user.uid).update({
                username: session.username,
                displayName: dv.displayName,
                avatar: pendingAvatar || ''
            });

            setSession({
                guest: false,
                uid: user.uid,
                username: session.username,
                displayName: dv.displayName,
                avatar: pendingAvatar || '',
                since: session.since
            });
            closeAccountDialog();
            if (window.OS && OS.util && OS.util.notify) OS.util.notify('Account updated', 'ok');
        } catch (err) {
            accountError.textContent = fbErrorText(err);
        } finally {
            profileBusy = false;
            if (saveBtn) saveBtn.disabled = false;
        }
    }

    function signOut() {
        saveGuest(false);
        saveTest(false);
        if (fbReady && auth && auth.currentUser) {
            auth.signOut().catch(() => {});
        }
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

    // Keep guest state in sync when another tab continues as guest or logs out.
    window.addEventListener('storage', (e) => {
        if (e.key !== SESSION_KEY) return;
        if (auth && auth.currentUser) return;
        if (loadGuest()) {
            setSession({ guest: true, displayName: 'Guest', avatar: '', since: Date.now() });
            hideGate();
        } else {
            setSession(null);
            showGate('login');
        }
    });

    /* ── Boot ── */
    renderAccountUI();
    if (gate) {
        if (fbReady) {
            // Wait for Firebase to restore the saved login. If it fails, show the gate.
            auth.onAuthStateChanged((user) => { handleAuthUser(user).catch(() => { setSession(null); showGate('login'); }); });
            setTimeout(() => {
                if (!session && gate && !gate.classList.contains('hidden')) {
                    // Still waiting for Firebase on a slow network; keep the gate up.
                }
            }, 0);
        } else if (loadTest()) {
            setSession(testSession());
            hideGate();
        } else if (loadGuest()) {
            setSession({ guest: true, displayName: 'Guest', avatar: '', since: Date.now() });
            hideGate();
        } else {
            showGate('login');
            if (registerError) registerError.textContent = '';
            if (loginError) loginError.textContent = 'Cannot reach the account service. Check your internet connection, or continue as guest.';
        }
    }

    window.OS = window.OS || {};
    window.OS.auth = {
        getUser: () => (session ? Object.assign({}, session) : null),
        isGuest: () => !!(session && session.guest),
        signOut,
        showGate,
        openAccount: openAccountDialog,
        attachAccountForm,
        onChange: (fn) => {
            if (typeof fn !== 'function') return () => {};
            listeners.push(fn);
            return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
        }
    };
})();
