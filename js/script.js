const portfolioScriptUrl = document.currentScript ? document.currentScript.src : '';
const portfolioMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

// Delegate navigation events because layout.html is loaded asynchronously.
document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const hamburger = event.target.closest('#hamburger');
    if (hamburger) {
        const mobileMenu = document.getElementById('mobile-menu');
        if (mobileMenu) {
            mobileMenu.classList.toggle('hidden');
        }
        return;
    }

    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
        const targetId = anchor.getAttribute('href');
        const targetElement = targetId && targetId !== '#' ? document.querySelector(targetId) : null;

        if (targetElement) {
            event.preventDefault();
            const mobileMenu = document.getElementById('mobile-menu');
            if (mobileMenu) {
                mobileMenu.classList.add('hidden');
            }

            window.scrollTo({
                top: targetElement.offsetTop - 60,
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

const gridOverlay = document.getElementById('grid-overlay');
if (gridOverlay && !portfolioMotionQuery.matches) {
    document.addEventListener('mousemove', function (event) {
        const pos = `${event.clientX}px ${event.clientY}px`;
        gridOverlay.style.maskPosition = pos;
        gridOverlay.style.webkitMaskPosition = pos;
    });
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
