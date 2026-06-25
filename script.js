var CONFIG = {
    apiKey: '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',
    freeModel: 'google/gemma-4-31b-it:free',
    premiumModel: 'google/gemma-4-31b-it:free',
};

var STORAGE_KEY = 'prolk_chats';
var OPENROUTER_API = 'https://openrouter.ai/api/v1';
var SITE_URL = window.location.origin;
var SITE_NAME = 'ProLk ai';

var isPremium = document.body.classList.contains('premium-page');

var elements = {
    sidebar: document.getElementById('sidebar'),
    toggleSidebar: document.getElementById('toggleSidebar'),
    chatList: document.getElementById('chatList'),
    newChatBtn: document.getElementById('newChatBtn'),
    messages: document.getElementById('messages'),
    promptInput: document.getElementById('promptInput'),
    sendBtn: document.getElementById('sendBtn'),
    logoutBtn: document.getElementById('logoutBtn'),
    subscribeBtn: document.getElementById('subscribeBtn'),
    subscribeBtnSidebar: document.getElementById('subscribeBtnSidebar'),
};

var state = {
    chats: [],
    activeChatId: null,
    abortController: null,
    sending: false,
};

(function init() {
    loadState();
    if (state.chats.length === 0) {
        createChat();
    } else {
        state.activeChatId = state.chats[0].id;
        renderSidebar();
        renderMessages();
    }
    bindEvents();
    if (elements.promptInput) elements.promptInput.focus();
    showSplash();
})();

function showSplash() {
    var splash = document.getElementById('welcomeSplash');
    if (!splash) return;
    var shown = sessionStorage.getItem('prolk_splash_shown');
    if (shown) { splash.remove(); return; }
    sessionStorage.setItem('prolk_splash_shown', '1');
    setTimeout(function () {
        splash.classList.add('splash-hide');
        setTimeout(function () { splash.remove(); }, 800);
    }, 2200);
}

function loadState() {
    try {
        var saved = localStorage.getItem(STORAGE_KEY);
        if (saved) state.chats = JSON.parse(saved);
    } catch (_) {}
}

function saveChats() {
    var data = state.chats.map(function (c) {
        return { id: c.id, title: c.title, messages: c.messages.map(function (m) { return { role: m.role, content: m.content }; }) };
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function createChat() {
    var chat = { id: genId(), title: 'New chat', messages: [] };
    state.chats.unshift(chat);
    state.activeChatId = chat.id;
    saveChats();
    renderSidebar();
    renderMessages();
    return chat;
}

function getActiveChat() {
    for (var i = 0; i < state.chats.length; i++) {
        if (state.chats[i].id === state.activeChatId) return state.chats[i];
    }
    return null;
}

function setActiveChat(id) {
    state.activeChatId = id;
    renderSidebar();
    renderMessages();
}

function deleteChat(id) {
    var updated = [];
    for (var i = 0; i < state.chats.length; i++) {
        if (state.chats[i].id !== id) updated.push(state.chats[i]);
    }
    state.chats = updated;
    if (state.activeChatId === id) {
        state.activeChatId = state.chats[0] ? state.chats[0].id : null;
    }
    saveChats();
    renderSidebar();
    renderMessages();
}

function renderSidebar() {
    if (!elements.chatList) return;
    elements.chatList.innerHTML = '';
    for (var i = 0; i < state.chats.length; i++) {
        var chat = state.chats[i];
        var div = document.createElement('div');
        div.className = 'chat-item' + (chat.id === state.activeChatId ? ' active' : '');
        var firstMsg = null;
        for (var j = 0; j < chat.messages.length; j++) {
            if (chat.messages[j].role === 'user') { firstMsg = chat.messages[j]; break; }
        }
        div.textContent = firstMsg
            ? firstMsg.content.slice(0, 40) + (firstMsg.content.length > 40 ? '...' : '')
            : 'New chat';
        div.title = firstMsg ? firstMsg.content : 'New chat';
        div.addEventListener('click', (function (id) { return function () { setActiveChat(id); }; })(chat.id));
        div.addEventListener('contextmenu', (function (id) { return function (e) { e.preventDefault(); if (confirm('Delete this chat?')) deleteChat(id); }; })(chat.id));
        elements.chatList.appendChild(div);
    }
}

function renderMessages() {
    if (!elements.messages) return;
    elements.messages.innerHTML = '';
    var chat = getActiveChat();
    if (!chat || chat.messages.length === 0) {
        var logo = isPremium
            ? '<span class="premium-badge">&#9733;</span> ProLk<span>ai</span>'
            : 'ProLk<span>ai</span>';
        elements.messages.innerHTML = '' +
            '<div class="empty-state">' +
            '<div class="empty-logo">' + logo + '</div>' +
            '<p>What would you like to explore?</p>' +
            '</div>';
        return;
    }
    for (var i = 0; i < chat.messages.length; i++) {
        appendMessageDOM(chat.messages[i].role, chat.messages[i].content);
    }
    scrollToBottom();
}

function appendMessageDOM(role, content) {
    var div = document.createElement('div');
    div.className = 'message ' + role;
    var avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'user' ? 'U' : (isPremium ? 'P' : 'A');
    var bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = markedParse(content || '');
    div.appendChild(avatar);
    div.appendChild(bubble);
    elements.messages.appendChild(div);
    scrollToBottom();
}

function updateLastBubble(role, content) {
    var msgs = elements.messages.querySelectorAll('.message.' + role);
    var last = msgs[msgs.length - 1];
    if (!last) return;
    var bubble = last.querySelector('.bubble');
    if (bubble) bubble.innerHTML = markedParse(content || '');
    scrollToBottom();
}

function showTyping() {
    var div = document.createElement('div');
    div.className = 'message assistant typing';
    div.id = 'typingIndicator';
    var avatarLetter = isPremium ? 'P' : 'A';
    div.innerHTML = '' +
        '<div class="avatar">' + avatarLetter + '</div>' +
        '<div class="bubble"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>';
    elements.messages.appendChild(div);
    scrollToBottom();
}

function removeTyping() {
    var el = document.getElementById('typingIndicator');
    if (el) el.remove();
}

function scrollToBottom() {
    requestAnimationFrame(function () { elements.messages.scrollTop = elements.messages.scrollHeight; });
}

function markedParse(text) {
    if (!text) return '';
    var html = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, function (_, lang, code) {
        return '<pre><code' + (lang ? ' class="language-' + lang + '"' : '') + '>' + escapeHtml(code.trim()) + '</code></pre>';
    });
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');
    html = html.replace(/^(\d+)\. (.+)$/gm, '<li>$2</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, function (m) { return m.indexOf('<ul>') === -1 ? '<ol>' + m + '</ol>' : m; });
    html = html.replace(/\n\n/g, '</p><p>');
    html = '<p>' + html + '</p>';
    html = html.replace(/<p><\/p>/g, '');
    return html;
}

function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getModel() {
    return isPremium ? CONFIG.premiumModel : CONFIG.freeModel;
}

async function sendMessage() {
    var text = elements.promptInput.value.trim();
    if (!text || state.sending) return;

    if (!CONFIG.apiKey || CONFIG.apiKey.indexOf('your-api-key') !== -1) {
        alert('Set your OpenRouter API key in CONFIG.apiKey (script.js)');
        return;
    }

    var chat = getActiveChat() || createChat();

    chat.messages.push({ role: 'user', content: text });
    appendMessageDOM('user', text);
    elements.promptInput.value = '';
    elements.promptInput.style.height = 'auto';
    state.sending = true;
    if (elements.sendBtn) elements.sendBtn.disabled = true;
    saveChats();
    renderSidebar();

    showTyping();

    var msgsForApi = chat.messages.map(function (m) { return { role: m.role, content: m.content }; });

    state.abortController = new AbortController();

    try {
        var res = await fetch(OPENROUTER_API + '/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + CONFIG.apiKey,
                'HTTP-Referer': SITE_URL,
                'X-Title': SITE_NAME,
            },
            body: JSON.stringify({
                model: getModel(),
                messages: msgsForApi,
                stream: true,
            }),
            signal: state.abortController.signal,
        });

        if (!res.ok) {
            var errData = await res.json().catch(function () { return {}; });
            removeTyping();
            var errMsg = (errData.error && errData.error.message) || 'HTTP ' + res.status;
            chat.messages.push({ role: 'assistant', content: 'Error: ' + errMsg });
            appendMessageDOM('assistant', 'Error: ' + errMsg);
            saveChats();
            renderSidebar();
            state.sending = false;
            if (elements.sendBtn) elements.sendBtn.disabled = false;
            return;
        }

        removeTyping();
        chat.messages.push({ role: 'assistant', content: '' });
        appendMessageDOM('assistant', '');

        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';
        var fullContent = '';

        while (true) {
            var result = await reader.read();
            if (result.done) break;
            buffer += decoder.decode(result.value, { stream: true });
            var lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (var li = 0; li < lines.length; li++) {
                var trimmed = lines[li].trim();
                if (!trimmed || trimmed.indexOf('data: ') !== 0) continue;
                var jsonStr = trimmed.slice(6);
                if (jsonStr === '[DONE]') continue;
                try {
                    var chunk = JSON.parse(jsonStr);
                    var delta = (chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content) || '';
                    fullContent += delta;
                    updateLastBubble('assistant', fullContent);
                } catch (_) {}
            }
        }

        chat.messages[chat.messages.length - 1].content = fullContent;
        saveChats();
        renderSidebar();
    } catch (err) {
        if (err.name === 'AbortError') {
            removeTyping();
            var chatNow = getActiveChat();
            if (chatNow) {
                var lastMsg = chatNow.messages[chatNow.messages.length - 1];
                if (lastMsg && lastMsg.role === 'assistant') {
                    updateLastBubble('assistant', lastMsg.content + ' [stopped]');
                }
            }
        } else {
            removeTyping();
            var errMsg2 = err.message || 'Request failed';
            chat.messages.push({ role: 'assistant', content: 'Error: ' + errMsg2 });
            appendMessageDOM('assistant', 'Error: ' + errMsg2);
            saveChats();
            renderSidebar();
        }
    }

    state.sending = false;
    if (elements.sendBtn) elements.sendBtn.disabled = false;
    state.abortController = null;
}

function bindEvents() {
    if (elements.newChatBtn) {
        elements.newChatBtn.addEventListener('click', function () { createChat(); if (elements.promptInput) elements.promptInput.focus(); });
    }
    if (elements.toggleSidebar) {
        elements.toggleSidebar.addEventListener('click', function () { elements.sidebar.classList.toggle('open'); });
    }
    if (elements.logoutBtn) {
        elements.logoutBtn.addEventListener('click', function () {
            if (window.ProLkAuth) { window.ProLkAuth.logout(); window.location.replace('index.html'); }
        });
    }
    if (elements.subscribeBtn) {
        elements.subscribeBtn.addEventListener('click', function () { window.location.href = 'subscribe.html'; });
    }
    if (elements.subscribeBtnSidebar) {
        elements.subscribeBtnSidebar.addEventListener('click', function () { window.location.href = 'subscribe.html'; });
    }
    if (elements.sendBtn) {
        elements.sendBtn.addEventListener('click', sendMessage);
    }
    if (elements.promptInput) {
        elements.promptInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
        });
        elements.promptInput.addEventListener('input', function () {
            elements.promptInput.style.height = 'auto';
            elements.promptInput.style.height = Math.min(elements.promptInput.scrollHeight, 180) + 'px';
        });
    }
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && state.abortController) { state.abortController.abort(); }
    });
    if (elements.messages) {
        elements.messages.addEventListener('click', function () { if (elements.sidebar) elements.sidebar.classList.remove('open'); });
    }
}
