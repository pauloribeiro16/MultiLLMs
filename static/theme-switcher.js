(function () {
    const themeToggleBtn = document.getElementById('themeToggle');
    const html = document.documentElement;

    // Function to set theme
    function setTheme(theme) {
        if (theme === 'dark') {
            html.setAttribute('data-theme', 'dark');
            if (themeToggleBtn) themeToggleBtn.innerHTML = '🌙';
        } else {
            html.removeAttribute('data-theme');
            if (themeToggleBtn) themeToggleBtn.innerHTML = '☀️';
        }
        localStorage.setItem('theme', theme);
    }

    // Initialize theme from localStorage
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);

    // Toggle event listener
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const currentTheme = html.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            setTheme(newTheme);
        });
    }
})();
