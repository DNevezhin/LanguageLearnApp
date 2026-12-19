let token = '';
let currentLessonId = '';
const completedLessonIds = new Set();
let availableLanguages = [];
const lessonsByLanguage = new Map();
let currentUserLogin = 'Пользователь';
let currentView = 'learning';

function showRegister() {
    document.getElementById('authSection').classList.add('hidden');
    document.getElementById('registerSection').classList.remove('hidden');
}

function showLogin() {
    document.getElementById('registerSection').classList.add('hidden');
    document.getElementById('authSection').classList.remove('hidden');
}

async function register() {
    const login = document.getElementById('regLoginInput').value;
    const password = document.getElementById('regPasswordInput').value;
    if (!login || !password) { alert("Заполните все поля!"); return; }
    const response = await fetch('https://localhost:7084/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password })
    });
    if (response.ok) { alert("Регистрация успешна!"); showLogin(); }
    else { alert("Ошибка регистрации."); }
}

async function login() {
    const login = document.getElementById('loginInput').value;
    const password = document.getElementById('passwordInput').value;
    if (!login || !password) { alert("Заполните все поля!"); return; }
    const response = await fetch('https://localhost:7084/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password })
    });
    if (response.ok) {
        const data = await response.json();
        token = data.token;
        currentUserLogin = data.login || data.userName || login;
        completedLessonIds.clear();
        lessonsByLanguage.clear();
        currentLessonId = '';
        document.getElementById('authSection').classList.add('hidden');
        document.getElementById('mainSection').classList.remove('hidden');
        document.getElementById('userAvatar').textContent = currentUserLogin.charAt(0).toUpperCase();
        document.getElementById('userLabel').textContent = currentUserLogin;
        await loadLanguages();
    } else { alert("Неверный логин или пароль"); }
}

async function loadLanguages() {
    try {
        // Загружаем языки и прогресс одновременно, но отображаем данные только после обоих запросов.
        const [languagesResponse, progressResponse] = await Promise.all([
            fetch('https://localhost:7084/api/languages', {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch('https://localhost:7084/api/progress/lessons', {
                headers: { 'Authorization': `Bearer ${token}` }
            })
        ]);

        if (!languagesResponse.ok) {
            throw new Error('Не удалось загрузить список языков.');
        }

        if (!progressResponse.ok) {
            throw new Error('Не удалось загрузить прогресс пользователя.');
        }

        const languages = await languagesResponse.json();
        const completedLessons = await progressResponse.json();

        availableLanguages = languages;
        completedLessonIds.clear();
        completedLessons.forEach(item => {
            completedLessonIds.add(String(item.lessonId));
        });

        const select = document.getElementById('languageSelect');
        select.innerHTML = '<option value="">Выберите язык...</option>';
        languages.forEach(lang => {
            const option = document.createElement('option');
            option.value = lang.id;
            option.text = lang.name;
            select.appendChild(option);
        });

        // Загружаем уроки всех языков, чтобы ЛК мог показать общий прогресс.
        await Promise.all(languages.map(async lang => {
            const lessonsResponse = await fetch(`https://localhost:7084/api/lessons/language/${lang.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!lessonsResponse.ok) {
                throw new Error(`Не удалось загрузить уроки языка ${lang.name}.`);
            }

            lessonsByLanguage.set(String(lang.id), await lessonsResponse.json());
        }));

        renderDashboard();
        refreshLessonsList();
        updateCompleteLessonButton();
    } catch (error) {
        console.error('Ошибка при загрузке данных пользователя:', error);
        alert(error.message || 'Не удалось загрузить данные пользователя. Попробуйте войти ещё раз.');
    }
}
async function loadLessons() {
    const langId = document.getElementById('languageSelect').value;
    if (!langId) return;
    const response = await fetch(`https://localhost:7084/api/lessons/language/${langId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (response.ok) {
        const lessons = await response.json();
        lessonsByLanguage.set(langId, lessons);
        renderLessonsList(lessons);
    }
}

function updateCompleteLessonButton() {
    const button = document.getElementById('completeLessonBtn');
    if (!button) return;

    const isCompleted = completedLessonIds.has(currentLessonId);
    button.disabled = isCompleted;
    button.textContent = isCompleted ? '✓ Урок пройден' : 'Отметить урок пройденным';
    button.classList.toggle('btn-success', isCompleted);
    button.classList.toggle('btn-primary', !isCompleted);
}

function showLesson(lesson) {
    document.getElementById('noLessonSelected').classList.add('hidden');
    document.getElementById('lessonContent').classList.remove('hidden');
    currentLessonId = lesson.id;
    document.getElementById('lessonTitle').innerText = lesson.title;
    document.getElementById('lessonTheory').innerText = lesson.theory;
    updateCompleteLessonButton();
    loadChatHistory(lesson.id);

    if (lesson.tasks && lesson.tasks.length > 0) {
        document.getElementById('taskDescription').innerText = lesson.tasks[0].description;
        document.getElementById('currentTaskId').value = lesson.tasks[0].id;
    } else {
        document.getElementById('taskDescription').innerText = "Задачи не найдены.";
        document.getElementById('currentTaskId').value = '';
    }
}

async function completeLesson() {
    if (!currentLessonId) {
        alert('Сначала выберите урок.');
        return;
    }

    const button = document.getElementById('completeLessonBtn');
    if (completedLessonIds.has(currentLessonId)) return;

    button.disabled = true;
    button.textContent = 'Сохраняем...';

    try {
        const response = await fetch('https://localhost:7084/api/progress/complete-lesson', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ lessonId: currentLessonId })
        });

        if (response.ok) {
            completedLessonIds.add(currentLessonId);
            updateCompleteLessonButton();
            refreshLessonsList();
            renderDashboard();
        } else {
            const errorText = await response.text();
            alert(errorText || 'Не удалось отметить урок пройденным.');
            button.disabled = false;
            button.textContent = 'Отметить урок пройденным';
        }
    } catch (error) {
        console.error('Ошибка при завершении урока:', error);
        alert('Не удалось связаться с сервером. Проверьте, запущен ли backend.');
        button.disabled = false;
        button.textContent = 'Отметить урок пройденным';
    }
}

function refreshLessonsList() {
    const langId = document.getElementById('languageSelect').value;
    const lessons = lessonsByLanguage.get(langId) || [];
    const list = document.getElementById('lessonsList');
    if (!list) return;
    Array.from(list.children).forEach((item, index) => {
        const lesson = lessons[index];
        if (lesson) item.innerText = lesson.title + (completedLessonIds.has(lesson.id) ? '  ✓' : '');
    });
}

async function openDashboardLesson(languageId, lessonId) {
    document.getElementById('languageSelect').value = languageId;
    showLearning();
    let lessons = lessonsByLanguage.get(String(languageId)) || [];
    if (!lessons.length) {
        await loadLessons();
        lessons = lessonsByLanguage.get(String(languageId)) || [];
    } else {
        renderLessonsList(lessons);
    }
    const lesson = lessons.find(item => String(item.id) === String(lessonId));
    if (lesson) showLesson(lesson);
}

function renderLessonsList(lessons) {
    const list = document.getElementById('lessonsList');
    list.innerHTML = '';
    lessons.forEach(lesson => {
        const li = document.createElement('li');
        li.className = 'list-group-item list-group-item-action';
        li.textContent = lesson.title + (completedLessonIds.has(lesson.id) ? '  ✓' : '');
        li.addEventListener('click', () => {
            if (currentView === 'dashboard') showLearning();
            showLesson(lesson);
            Array.from(list.children).forEach(item => item.classList.remove('active'));
            li.classList.add('active');
        });
        list.appendChild(li);
    });
}

function showLearning() {
    currentView = 'learning';
    document.body.classList.remove('dashboard-active');
    document.getElementById('dashboardView').classList.add('hidden');
    document.getElementById('learningView').classList.remove('hidden');
    document.getElementById('userLabel').textContent = 'Мой кабинет';
    const trigger = document.getElementById('accountTrigger');
    trigger.onclick = toggleAccount;
    trigger.disabled = false;
}

function showDashboard() {
    currentView = 'dashboard';
    document.body.classList.add('dashboard-active');
    document.getElementById('learningView').classList.add('hidden');
    document.getElementById('dashboardView').classList.remove('hidden');
    document.getElementById('userLabel').textContent = currentUserLogin;
    const trigger = document.getElementById('accountTrigger');
    trigger.onclick = null;
    trigger.disabled = true;
    renderDashboard();
}

function toggleAccount() {
    if (currentView === 'dashboard') showLearning();
    else showDashboard();
}

function renderDashboard() {
    const totalLessons = availableLanguages.reduce((sum, language) => {
        return sum + (lessonsByLanguage.get(String(language.id)) || []).length;
    }, 0);
    const completedTotal = completedLessonIds.size;
    document.getElementById('dashboardUserName').textContent = currentUserLogin;
    document.getElementById('dashboardCompletedLessons').textContent = completedTotal;
    document.getElementById('dashboardTotalLessons').textContent = totalLessons || '—';
    document.getElementById('dashboardProgress').textContent = totalLessons ? `${Math.min(100, Math.round(completedTotal / totalLessons * 100))}%` : '—';
    document.getElementById('dashboardProgressBar').style.width = totalLessons ? `${Math.min(100, completedTotal / totalLessons * 100)}%` : '0%';


}

function appendMessage(text, isUser) {
    const chatMessages = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = isUser ? 'msg-user' : 'msg-ai';
    div.innerText = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;
    appendMessage(text, true);
    input.value = '';
    const response = await fetch('https://localhost:7084/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ lessonId: currentLessonId, text: text })
    });
    if (response.ok) {
        const data = await response.json();
        appendMessage(data.answer, false);
    } else { appendMessage("Ошибка при запросе к ИИ.", false); }
}

async function checkCode() {
    const code = document.getElementById('codeInput').value;
    if (!code) { alert("Напишите код!"); return; }
    appendMessage(`Вот мой код:\n${code}`, true);
    const response = await fetch('https://localhost:7084/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ lessonId: currentLessonId, text: `Проверь мой код:\n${code}` })
    });
    if (response.ok) {
        const data = await response.json();
        appendMessage(data.answer, false);
    } else { appendMessage("Ошибка при запросе к ИИ.", false); }
}

function handleKeyPress(event) {
    if (event.key === 'Enter') { sendChatMessage(); }
}

async function loadChatHistory(lessonId) {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = '';
    const response = await fetch(`https://localhost:7084/api/chat/history/${lessonId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (response.ok) {
        const history = await response.json();
        history.forEach(msg => {
            const isAi = msg.isFromAi !== undefined ? msg.isFromAi : msg.IsFromAi;
            const text = msg.text !== undefined ? msg.text : msg.Text;
            appendMessage(text, !isAi);
        });
    }
}

async function clearChat() {
    if (!confirm("Вы уверены, что хотите очистить историю?")) return;
    const response = await fetch(`https://localhost:7084/api/chat/history/${currentLessonId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (response.ok) {
        document.getElementById('chatMessages').innerHTML = '';
    } else {
        alert("Ошибка при очистке");
    }
}
