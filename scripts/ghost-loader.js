// Ленивая загрузка призрака UM-13: скрипт весит ~34 КБ gzip и нужен только
// для пасхалки, поэтому не грузим его на первом рендере и не грузим вообще
// тем, кто быстро ушёл со страницы.
//   quiet (лендинг): призрак приходит после 60с бездействия — грузим после
//     5с паузы (любое действие сбрасывает таймер), внутренний таймер даёт ~65с;
//   editor (/app): призрак приходит после 30с простоя — грузим по первому
//     действию пользователя или через 3с (внутренний таймер даёт ~33с);
//   page (пасхалки/404): грузим в простое после загрузки.
// Стили призрака (render-blocking в <head> раньше) подключаем вместе со скриптом.
// Режим живёт на <html data-um13-mode>: Vite при сборке переписывает тег модуля
// и теряет его собственные атрибуты, а атрибут <html> сохраняется.
import ghostCssUrl from '../styles/um13-ghost.css?url';

(function () {
    const nav = navigator;
    // Экономия трафика: при включённом Save-Data декоративный скрипт не грузим
    if (nav && nav.connection && nav.connection.saveData) return;

    const mode =
        document.documentElement.getAttribute('data-um13-mode') ||
        (/\/app\/?$|\/app\?/.test(location.pathname + location.search) ? 'editor' : 'page');

    let loaded = false;
    let timer = 0;
    const handlers = [];

    function on(ev, fn) {
        window.addEventListener(ev, fn, { passive: true });
        handlers.push([ev, fn]);
    }

    function cleanup() {
        clearTimeout(timer);
        for (const [ev, fn] of handlers) window.removeEventListener(ev, fn);
        handlers.length = 0;
    }

    function load() {
        if (loaded) return;
        loaded = true;
        cleanup();

        if (!document.querySelector('link[data-um13-ghost-css]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = ghostCssUrl;
            link.setAttribute('data-um13-ghost-css', '');
            document.head.appendChild(link);
        }

        const s = document.createElement('script');
        s.src = '/um13-ghost.js?v=6';
        if (mode === 'quiet' || mode === 'editor') s.setAttribute('data-um13-mode', mode);
        s.onload = function () {
            window.dispatchEvent(new Event('um13:ghost-ready'));
        };
        document.body.appendChild(s);
    }

    function scheduleIdle(timeout) {
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(load, { timeout });
        } else {
            timer = setTimeout(load, Math.min(timeout, 1200));
        }
    }

    if (mode === 'page') {
        scheduleIdle(2000);
    } else if (mode === 'editor') {
        ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
            on(ev, load);
        });
        timer = setTimeout(load, 3000);
    } else {
        function resetQuietTimer() {
            clearTimeout(timer);
            timer = setTimeout(load, 5000);
        }
        ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) {
            on(ev, resetQuietTimer);
        });
        resetQuietTimer();
    }
})();
