(function () {
    var INVITE_CODES = [
        'szx-prolk-1',  'szx-prolk-2',  'szx-prolk-3',  'szx-prolk-4',
        'szx-prolk-5',  'szx-prolk-6',  'szx-prolk-7',  'szx-prolk-8',
        'szx-prolk-9',  'szx-prolk-10', 'szx-prolk-11', 'szx-prolk-12',
        'szx-prolk-13', 'szx-prolk-14', 'szx-prolk-15', 'szx-prolk-16',
        'szx-prolk-17', 'szx-prolk-18', 'szx-prolk-19', 'szx-prolk-20',
    ];

    var USERS_KEY = 'prolk_users';
    var AUTH_KEY = 'prolk_session';
    var USED_KEY = 'prolk_used_codes';

    function getUsers() {
        try { return JSON.parse(localStorage.getItem(USERS_KEY) || '{}'); }
        catch (_) { return {}; }
    }

    function saveUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    function getSession() {
        try { return JSON.parse(localStorage.getItem(AUTH_KEY)); }
        catch (_) { return null; }
    }

    function saveSession(username, premium) {
        localStorage.setItem(AUTH_KEY, JSON.stringify({ username: username, premium: premium || false }));
    }

    function clearSession() {
        localStorage.removeItem(AUTH_KEY);
    }

    function getUsedCodes() {
        try { return JSON.parse(localStorage.getItem(USED_KEY) || '[]'); }
        catch (_) { return []; }
    }

    function markCodeUsed(code) {
        var used = getUsedCodes();
        if (used.indexOf(code) === -1) {
            used.push(code);
            localStorage.setItem(USED_KEY, JSON.stringify(used));
        }
    }

    window.ProLkAuth = {
        register: function (username, password) {
            var users = getUsers();
            var key = username.trim().toLowerCase();
            if (users[key]) return { ok: false, error: 'Username already exists.' };
            users[key] = { username: username.trim(), password: password, premium: false };
            saveUsers(users);
            saveSession(username.trim(), false);
            return { ok: true };
        },

        login: function (username, password) {
            var users = getUsers();
            var key = username.trim().toLowerCase();
            var user = users[key];
            if (!user) return { ok: false, error: 'Username not found.' };
            if (user.password !== password) return { ok: false, error: 'Incorrect password.' };
            saveSession(user.username, user.premium || false);
            return { ok: true };
        },

        logout: function () {
            clearSession();
        },

        getSession: function () {
            return getSession();
        },

        isLoggedIn: function () {
            return getSession() !== null;
        },

        getUsername: function () {
            var s = getSession();
            return s ? s.username : null;
        },

        isPremium: function () {
            var s = getSession();
            return s ? s.premium === true : false;
        },

        activatePremium: function (code) {
            code = code.trim().toLowerCase();
            if (INVITE_CODES.indexOf(code) === -1) return { ok: false, error: 'Invalid invitation code.' };
            var used = getUsedCodes();
            if (used.indexOf(code) !== -1) return { ok: false, error: 'used' };
            markCodeUsed(code);
            var session = getSession();
            if (session) {
                saveSession(session.username, true);
                var users = getUsers();
                var key = session.username.trim().toLowerCase();
                if (users[key]) {
                    users[key].premium = true;
                    saveUsers(users);
                }
            }
            return { ok: true };
        },

        getInviteCodes: function () {
            return INVITE_CODES;
        },
    };

    var isAuthPage = document.querySelector('.auth-page') !== null;
    var isChatPage = document.querySelector('.free-page') !== null;
    var isSubscribePage = document.querySelector('.subscribe-page') !== null;
    var isPremiumPage = document.querySelector('.premium-page') !== null;

    if (isAuthPage) {
        if (window.ProLkAuth.isLoggedIn()) {
            window.location.replace('chat.html');
            return;
        }

        var tabs = document.querySelectorAll('.auth-tab');
        var loginForm = document.getElementById('loginForm');
        var registerForm = document.getElementById('registerForm');

        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                tabs.forEach(function (t) { t.classList.remove('active'); });
                this.classList.add('active');
                if (this.dataset.tab === 'login') {
                    loginForm.classList.remove('hidden');
                    registerForm.classList.add('hidden');
                } else {
                    loginForm.classList.add('hidden');
                    registerForm.classList.remove('hidden');
                }
            });
        });

        document.getElementById('loginForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var err = document.getElementById('loginError');
            err.classList.add('hidden');
            var username = document.getElementById('loginUsername').value.trim();
            var password = document.getElementById('loginPassword').value;
            if (!username || !password) { err.textContent = 'Fill all fields.'; err.classList.remove('hidden'); return; }
            var result = window.ProLkAuth.login(username, password);
            if (!result.ok) { err.textContent = result.error; err.classList.remove('hidden'); return; }
            window.location.replace('chat.html');
        });

        document.getElementById('registerForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var err = document.getElementById('registerError');
            err.classList.add('hidden');
            var username = document.getElementById('regUsername').value.trim();
            var password = document.getElementById('regPassword').value;
            var confirm = document.getElementById('regConfirm').value;
            if (!username || !password || !confirm) { err.textContent = 'Fill all fields.'; err.classList.remove('hidden'); return; }
            if (password !== confirm) { err.textContent = 'Passwords do not match.'; err.classList.remove('hidden'); return; }
            if (password.length < 4) { err.textContent = 'Password must be at least 4 characters.'; err.classList.remove('hidden'); return; }
            var result = window.ProLkAuth.register(username, password);
            if (!result.ok) { err.textContent = result.error; err.classList.remove('hidden'); return; }
            window.location.replace('chat.html');
        });
    }

    if (isChatPage) {
        if (!window.ProLkAuth.isLoggedIn()) {
            window.location.replace('index.html');
            return;
        }
        var nameEl = document.getElementById('userNameDisplay');
        if (nameEl) nameEl.textContent = window.ProLkAuth.getUsername();
        var planEl = document.getElementById('userPlanDisplay');
        if (planEl) planEl.textContent = window.ProLkAuth.isPremium() ? 'PREMIUM' : 'Free';
    }

    if (isSubscribePage) {
        if (!window.ProLkAuth.isLoggedIn()) {
            window.location.replace('index.html');
            return;
        }
        if (window.ProLkAuth.isPremium()) {
            window.location.replace('premium.html');
            return;
        }

        document.getElementById('subscribeForm').addEventListener('submit', function (e) {
            e.preventDefault();
            var err = document.getElementById('subscribeError');
            err.classList.add('hidden');
            var code = document.getElementById('inviteInput').value.trim().toLowerCase();
            if (!code) { err.textContent = 'Enter an invitation code.'; err.classList.remove('hidden'); return; }

            var result = window.ProLkAuth.activatePremium(code);
            if (!result.ok) {
                if (result.error === 'used') {
                    document.getElementById('usedModal').classList.remove('hidden');
                } else {
                    err.textContent = result.error;
                    err.classList.remove('hidden');
                }
                return;
            }
            window.location.replace('premium.html');
        });

        document.getElementById('usedOk').addEventListener('click', function () {
            document.getElementById('usedModal').classList.add('hidden');
        });
        document.getElementById('usedModal').addEventListener('click', function (e) {
            if (e.target === this) this.classList.add('hidden');
        });
    }

    if (isPremiumPage) {
        if (!window.ProLkAuth.isLoggedIn()) {
            window.location.replace('index.html');
            return;
        }
        if (!window.ProLkAuth.isPremium()) {
            window.location.replace('subscribe.html');
            return;
        }
        var nameEl2 = document.getElementById('userNameDisplay');
        if (nameEl2) nameEl2.textContent = window.ProLkAuth.getUsername();
    }
})();
