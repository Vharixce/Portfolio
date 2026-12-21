const portfolioScriptUrl = document.currentScript ? document.currentScript.src : '';
const portfolioMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const visualPreferences = {
    rain: { toggleId: 'ambient-rain-toggle', storageKey: 'portfolio-reverse-rain' },
    feathers: { toggleId: 'ambient-feathers-toggle', storageKey: 'portfolio-visual-feathers' },
    grid: { toggleId: 'ambient-grid-toggle', storageKey: 'portfolio-visual-grid' },
    rays: { toggleId: 'ambient-rays-toggle', storageKey: 'portfolio-visual-rays' },
    glow: { toggleId: 'ambient-glow-toggle', storageKey: 'portfolio-visual-glow' }
};

function visualPreference(name) {
    try {
        return window.localStorage.getItem(visualPreferences[name].storageKey) !== 'false';
    } catch (_) {
        return true;
    }
}

function publishVisualPreference(name, enabled) {
    if (name === 'rain') {
        document.documentElement.classList.toggle('ambient-rain-enabled', enabled);
        window.dispatchEvent(new CustomEvent('portfolio:rainchange', { detail: { enabled } }));
        return;
    }
    window.dispatchEvent(new CustomEvent('portfolio:visualchange', { detail: { name, enabled } }));
}

const topColorStorageKey = 'portfolio-top-backdrop';
const topColorDefault = '#2e2a26';

function storedTopColor() {
    try {
        return window.localStorage.getItem(topColorStorageKey) || topColorDefault;
    } catch (_) {
        return topColorDefault;
    }
}

function applyTopColor(color) {
    document.documentElement.style.setProperty('--top-backdrop', color);
}

function updateNavLayer() {
    const settings = document.getElementById('ambient-settings');
    const mobileMenu = document.getElementById('mobile-menu');
    const open = (settings && !settings.hidden) || (mobileMenu && !mobileMenu.classList.contains('hidden'));
    document.body.classList.toggle('ambient-nav-open', !!open);
}

function closeAmbientSettings() {
    const settings = document.getElementById('ambient-settings');
    const button = document.getElementById('ambient-menu-button');
    if (settings) {
        settings.hidden = true;
    }
    if (button) {
        button.setAttribute('aria-expanded', 'false');
    }
    updateNavLayer();
}

function syncAmbientMenu() {
    Object.keys(visualPreferences).forEach((name) => {
        const toggle = document.getElementById(visualPreferences[name].toggleId);
        if (toggle) {
            toggle.checked = visualPreference(name);
        }
    });
    const topColorInput = document.getElementById('ambient-top-color');
    if (topColorInput) {
        topColorInput.value = storedTopColor();
    }
    updateNavLayer();
}

// Delegate navigation events because layout.html is loaded asynchronously.
document.addEventListener('input', function (event) {
    if (!event.target || event.target.id !== 'ambient-top-color') {
        return;
    }
    applyTopColor(event.target.value);
});

document.addEventListener('change', function (event) {
    if (!event.target || event.target.id !== 'ambient-top-color') {
        return;
    }
    try {
        window.localStorage.setItem(topColorStorageKey, event.target.value);
    } catch (_) {
        // The color still applies when storage is unavailable.
    }
});

document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const settings = document.getElementById('ambient-settings');
    const ambientButton = event.target.closest('#ambient-menu-button');
    if (ambientButton) {
        event.preventDefault();
        if (settings) {
            settings.hidden = !settings.hidden;
            ambientButton.setAttribute('aria-expanded', String(!settings.hidden));
        }
        updateNavLayer();
        return;
    }

    if (settings && !settings.hidden && !event.target.closest('#ambient-settings')) {
        closeAmbientSettings();
    }

    const hamburger = event.target.closest('#hamburger');
    if (hamburger) {
        const mobileMenu = document.getElementById('mobile-menu');
        if (mobileMenu) {
            mobileMenu.classList.toggle('hidden');
            hamburger.setAttribute('aria-expanded', String(!mobileMenu.classList.contains('hidden')));
        }
        updateNavLayer();
        return;
    }

    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
        closeAmbientSettings();
        const targetId = anchor.getAttribute('href');
        const targetElement = targetId && targetId !== '#' ? document.querySelector(targetId) : null;

        if (targetElement) {
            event.preventDefault();
            const mobileMenu = document.getElementById('mobile-menu');
            if (mobileMenu) {
                mobileMenu.classList.add('hidden');
            }
            const mobileButton = document.getElementById('hamburger');
            if (mobileButton) {
                mobileButton.setAttribute('aria-expanded', 'false');
            }
            updateNavLayer();

            window.scrollTo({
                top: targetElement.getBoundingClientRect().top + window.scrollY - 60,
                behavior: portfolioMotionQuery.matches ? 'auto' : 'smooth'
            });
        }
    }

    const copyLink = event.target.closest('.copy-link');
    if (copyLink) {
        event.preventDefault();
        const textToCopy = copyLink.textContent;

        if (!navigator.clipboard) {
            console.error('Clipboard access is not available.');
            return;
        }

        navigator.clipboard.writeText(textToCopy).then(function () {
            alert('Text copied to clipboard: ' + textToCopy);
        }).catch(function (err) {
            console.error('Could not copy text: ', err);
        });
    }
});

document.addEventListener('change', function (event) {
    if (!event.target) {
        return;
    }

    const name = Object.keys(visualPreferences).find(
        (key) => visualPreferences[key].toggleId === event.target.id
    );
    if (!name) {
        return;
    }

    const enabled = !!event.target.checked;
    try {
        window.localStorage.setItem(visualPreferences[name].storageKey, String(enabled));
    } catch (_) {
        // The visual still works when storage is unavailable.
    }
    publishVisualPreference(name, enabled);
});

document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
        closeAmbientSettings();
    }
});

const navContainer = document.getElementById('nav-container');
if (navContainer && typeof MutationObserver !== 'undefined') {
    const menuObserver = new MutationObserver(syncAmbientMenu);
    menuObserver.observe(navContainer, { childList: true, subtree: true });
}
syncAmbientMenu();
applyTopColor(storedTopColor());
Object.keys(visualPreferences).forEach((name) => publishVisualPreference(name, visualPreference(name)));

if (window.tailwind) {
    window.tailwind.config = {
        theme: {
            extend: {
                colors: {
                    primary: '#289c68',
                    secondary: '#099492',
                    tertiary: '#ab002b',
                    dark: '#000000',
                    light: '#ffffff'
                }
            }
        }
    };
}

// Load the shared ambient layer on every page that includes this script.
if (portfolioScriptUrl && !document.querySelector('script[data-ambient]')) {
    const ambientStyles = document.createElement('link');
    ambientStyles.rel = 'stylesheet';
    ambientStyles.href = new URL('../css/ambient.css', portfolioScriptUrl).href;
    ambientStyles.dataset.ambient = 'true';
    document.head.appendChild(ambientStyles);

    const ambientScript = document.createElement('script');
    ambientScript.src = new URL('ambient.js', portfolioScriptUrl).href;
    ambientScript.dataset.ambient = 'true';
    ambientScript.async = false;
    document.body.appendChild(ambientScript);
}
