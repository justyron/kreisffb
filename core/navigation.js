'use strict';
(() => {
    const nav = document.querySelector('.editor-nav');
    if (!nav)
        return;
    const current = location.pathname.split('/').pop();
    const entries = [['admin.html', 'Studio'], ['editor.html', 'Точки / стрілки'], ['zones-editor.html', 'Території'], ['presets-editor.html', 'Іконки'], ['index.html', 'Карта']];
    nav.replaceChildren();
    nav.setAttribute('aria-label', 'Навігація Studio');
    for (const [url, label] of entries) {
        const a = document.createElement('a');
        a.href = url;
        a.className = 'button';
        a.textContent = label;
        if (url === current)
            a.setAttribute('aria-current', 'page');
        nav.append(a);
    }
})();
