const portfolioScriptUrl = document.currentScript ? document.currentScript.src : '';
const portfolioMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const visualPreferences = {
    rain: { toggleId: 'ambient-rain-toggle', storageKey: 'portfolio-reverse-rain' },
    feathers: { toggleId: 'ambient-feathers-toggle', storageKey: 'portfolio-visual-feathers' },
    grid: { toggleId: 'ambient-grid-toggle', storageKey: 'portfolio-visual-grid' },
    rays: { toggleId: 'ambient-rays-toggle', storageKey: 'portfolio-visual-rays' },
    glow: { toggleId: 'ambient-glow-toggle', storageKey: 'portfolio-visual-glow' }
};

const gridTrianglePreferences = {
    saturation: {
        inputId: 'ambient-grid-saturation',
        outputId: 'ambient-grid-saturation-value',
        storageKey: 'portfolio-grid-triangle-saturation',
        defaultValue: 200,
        maxValue: 300
    },
    brightness: {
        inputId: 'ambient-grid-brightness',
        outputId: 'ambient-grid-brightness-value',
        storageKey: 'portfolio-grid-triangle-brightness',
        defaultValue: 110,
        maxValue: 200
    }
};
const gridTriangleValues = {};

function normalizeGridTriangleValue(name, value) {
    const preference = gridTrianglePreferences[name];
    const numeric = Number(value);
    return Number.isFinite(numeric)
        ? Math.max(0, Math.min(preference.maxValue, Math.round(numeric)))
        : preference.defaultValue;
}

function storedGridTriangleValue(name) {
    const preference = gridTrianglePreferences[name];
    try {
        const stored = window.localStorage.getItem(preference.storageKey);
        return stored === null || stored.trim() === '' ? preference.defaultValue : normalizeGridTriangleValue(name, stored);
    } catch (_) {
        return preference.defaultValue;
    }
}

Object.keys(gridTrianglePreferences).forEach((name) => {
    gridTriangleValues[name] = storedGridTriangleValue(name);
});

function syncGridTriangleControl(name) {
    const preference = gridTrianglePreferences[name];
    const value = gridTriangleValues[name];
    const input = document.getElementById(preference.inputId);
    const output = document.getElementById(preference.outputId);
    const valueText = `${value}%`;

    if (input) {
        input.value = String(value);
        input.setAttribute('aria-valuetext', valueText);
    }
    if (output && output.textContent !== valueText) {
        output.textContent = valueText;
    }
}

function syncGridTriangleControls() {
    Object.keys(gridTrianglePreferences).forEach((name) => syncGridTriangleControl(name));
}

function publishGridTrianglePreference(name) {
    window.dispatchEvent(new CustomEvent('portfolio:gridtrianglechange', {
        detail: { name, value: gridTriangleValues[name] / 100 }
    }));
}

function updateGridTrianglePreference(name, value, persist = false) {
    gridTriangleValues[name] = normalizeGridTriangleValue(name, value);
    syncGridTriangleControl(name);
    if (persist) {
        try {
            window.localStorage.setItem(
                gridTrianglePreferences[name].storageKey,
                String(gridTriangleValues[name])
            );
        } catch (_) {
            // The setting still applies when storage is unavailable.
        }
    }
    publishGridTrianglePreference(name);
}

const featherSizePreference = {
    inputId: 'ambient-feather-size',
    outputId: 'ambient-feather-size-value',
    storageKey: 'portfolio-feather-size'
};
const featherSizeDefault = 100;

function normalizeFeatherSize(value) {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.max(50, Math.min(200, Math.round(numeric))) : featherSizeDefault;
}

function storedFeatherSize() {
    try {
        const stored = window.localStorage.getItem(featherSizePreference.storageKey);
        return stored === null || stored.trim() === '' ? featherSizeDefault : normalizeFeatherSize(stored);
    } catch (_) {
        return featherSizeDefault;
    }
}

let featherSizeValue = storedFeatherSize();

function syncFeatherSizeControl() {
    const input = document.getElementById(featherSizePreference.inputId);
    const output = document.getElementById(featherSizePreference.outputId);
    const valueText = `${featherSizeValue}%`;

    if (input) {
        input.value = String(featherSizeValue);
        input.setAttribute('aria-valuetext', valueText);
    }
    if (output && output.textContent !== valueText) {
        output.textContent = valueText;
    }
}

function publishFeatherSize() {
    window.dispatchEvent(new CustomEvent('portfolio:feathersizechange', {
        detail: { scale: featherSizeValue / 100 }
    }));
}

function updateFeatherSize(value, persist = false) {
    featherSizeValue = normalizeFeatherSize(value);
    syncFeatherSizeControl();
    if (persist) {
        try {
            window.localStorage.setItem(featherSizePreference.storageKey, String(featherSizeValue));
        } catch (_) {
            // The setting still applies when storage is unavailable.
        }
    }
    publishFeatherSize();
}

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
const topColorDefault = '#171300';
const legacyTopColorDefaults = ['#2e2a26', '#071700'];
const glowColorStorageKey = 'portfolio-cursor-glow-color';
const glowColorDefault = '#614d00';
let activeTopColor = topColorDefault;
let activeGlowColor = glowColorDefault;
let activeColorTarget = 'top';
let topColorWheel = null;

function normalizeHexColor(value) {
    let hex = String(value || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) {
        hex = hex.split('').map((part) => part + part).join('');
    }
    return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
}

function storedTopColor() {
    try {
        const stored = normalizeHexColor(window.localStorage.getItem(topColorStorageKey));
        return !stored || legacyTopColorDefaults.includes(stored) ? topColorDefault : stored;
    } catch (_) {
        return topColorDefault;
    }
}

function storedGlowColor() {
    try {
        return normalizeHexColor(window.localStorage.getItem(glowColorStorageKey)) || glowColorDefault;
    } catch (_) {
        return glowColorDefault;
    }
}

function persistTopColor(color) {
    const normalized = normalizeHexColor(color);
    if (!normalized) {
        return;
    }
    try {
        window.localStorage.setItem(topColorStorageKey, normalized);
    } catch (_) {
        // The color still applies when storage is unavailable.
    }
}

function persistGlowColor(color) {
    const normalized = normalizeHexColor(color);
    if (!normalized) {
        return;
    }
    try {
        window.localStorage.setItem(glowColorStorageKey, normalized);
    } catch (_) {
        // The color still applies when storage is unavailable.
    }
}

function hexToRgb(hex) {
    const normalized = normalizeHexColor(hex) || topColorDefault;
    const value = Number.parseInt(normalized.slice(1), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(rgb) {
    return `#${rgb.map((part) => Math.max(0, Math.min(255, Math.round(part)))
        .toString(16).padStart(2, '0')).join('')}`;
}

// HSV helpers and the wheel interaction are adapted from the Remmin color picker.
function hsvToRgb(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] :
        h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function hsvToHex(h, s, v) {
    return rgbToHex(hsvToRgb(h, s, v));
}

function hexToHsv(hex) {
    const [r, g, b] = hexToRgb(hex).map((part) => part / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta) {
        if (max === r) {
            h = 60 * (((g - b) / delta) % 6);
        } else if (max === g) {
            h = 60 * ((b - r) / delta + 2);
        } else {
            h = 60 * ((r - g) / delta + 4);
        }
    }
    return [(h + 360) % 360, max ? delta / max : 0, max];
}

function applyTopColor(color) {
    const normalized = normalizeHexColor(color) || topColorDefault;
    activeTopColor = normalized;
    document.documentElement.style.setProperty('--top-backdrop', normalized);

    const swatch = document.getElementById('ambient-top-color-swatch');
    if (swatch) {
        swatch.style.backgroundColor = normalized;
    }
}

function applyGlowColor(color) {
    const normalized = normalizeHexColor(color) || glowColorDefault;
    activeGlowColor = normalized;
    const [red, green, blue] = hexToRgb(normalized);
    document.documentElement.style.setProperty('--cursor-glow-rgb', `${red}, ${green}, ${blue}`);

    const swatch = document.getElementById('ambient-glow-color-swatch');
    if (swatch) {
        swatch.style.backgroundColor = normalized;
    }
}

function updateColorPicker(color, syncWheel = true) {
    const normalized = normalizeHexColor(color);
    if (!normalized) {
        return;
    }

    const hexInput = document.getElementById('ambient-color-hex');
    if (hexInput) {
        if (document.activeElement !== hexInput) {
            hexInput.value = normalized;
        }
        const [red, green, blue] = hexToRgb(normalized);
        const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
        hexInput.style.backgroundColor = normalized;
        hexInput.style.color = luminance > 0.6 ? '#171717' : '#ffffff';
        hexInput.style.textShadow = luminance > 0.6 ? 'none' : '0 1px 2px rgba(0, 0, 0, 0.7)';
    }

    if (syncWheel && topColorWheel) {
        topColorWheel.setColor(normalized);
    }
}

function applyActiveColor(color, syncWheel = true) {
    const fallback = activeColorTarget === 'glow' ? glowColorDefault : topColorDefault;
    const normalized = normalizeHexColor(color) || fallback;
    if (activeColorTarget === 'glow') {
        applyGlowColor(normalized);
    } else {
        applyTopColor(normalized);
    }
    updateColorPicker(normalized, syncWheel);
}

function persistActiveColor(color) {
    if (activeColorTarget === 'glow') {
        persistGlowColor(color);
    } else {
        persistTopColor(color);
    }
}

function buildTopColorWheel(container, current, onPick, onDone) {
    const canvas = container.querySelector('#ambient-color-canvas');
    const slider = container.querySelector('#ambient-brightness');
    if (!canvas || !slider) {
        return null;
    }
    const context = canvas.getContext('2d');
    if (!context) {
        return null;
    }

    let [h, s, v] = hexToHsv(current);
    const size = 176;
    const center = size / 2;
    const radius = 84;
    let frame = 0;

    function currentHex() {
        return hsvToHex(h, s, v);
    }

    function paint() {
        frame = 0;
        const image = context.createImageData(size, size);
        for (let y = 0; y < size; y += 1) {
            for (let x = 0; x < size; x += 1) {
                const dx = x - center;
                const dy = y - center;
                const distance = Math.hypot(dx, dy);
                const index = (y * size + x) * 4;
                if (distance > radius) {
                    continue;
                }
                const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
                const [red, green, blue] = hsvToRgb(hue, distance / radius, v);
                image.data[index] = red;
                image.data[index + 1] = green;
                image.data[index + 2] = blue;
                image.data[index + 3] = 255;
            }
        }
        context.putImageData(image, 0, 0);

        const angle = h * Math.PI / 180;
        const markerRadius = s * radius;
        context.beginPath();
        context.arc(center + Math.cos(angle) * markerRadius,
            center + Math.sin(angle) * markerRadius, 6, 0, Math.PI * 2);
        context.lineWidth = 3;
        context.strokeStyle = '#ffffff';
        context.stroke();
        context.lineWidth = 1;
        context.strokeStyle = '#000000';
        context.stroke();
    }

    function schedule() {
        if (!frame) {
            frame = window.requestAnimationFrame(paint);
        }
    }

    function pick(event) {
        const rect = canvas.getBoundingClientRect();
        const dx = (event.clientX - rect.left) * (size / rect.width) - center;
        const dy = (event.clientY - rect.top) * (size / rect.height) - center;
        h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        s = Math.min(1, Math.hypot(dx, dy) / radius);
        schedule();
        onPick(currentHex());
    }

    function setColor(color) {
        const normalized = normalizeHexColor(color);
        if (!normalized) {
            return;
        }
        [h, s, v] = hexToHsv(normalized);
        slider.value = String(Math.round(v * 100));
        if (frame) {
            window.cancelAnimationFrame(frame);
            frame = 0;
        }
        paint();
    }

    canvas.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        canvas.focus({ preventScroll: true });
        try {
            canvas.setPointerCapture(event.pointerId);
        } catch (_) {
            // Pointer capture is optional; dragging still works without it.
        }
        pick(event);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (event.buttons) {
            pick(event);
        }
    });
    canvas.addEventListener('pointerup', () => onDone(currentHex()));
    canvas.addEventListener('pointercancel', () => onDone(currentHex()));
    canvas.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            h = (h + (event.key === 'ArrowLeft' ? -3 : 3) + 360) % 360;
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            s = Math.max(0, Math.min(1, s + (event.key === 'ArrowUp' ? 0.03 : -0.03)));
        } else {
            return;
        }
        event.preventDefault();
        schedule();
        onPick(currentHex());
        onDone(currentHex());
    });

    slider.addEventListener('input', () => {
        v = Number(slider.value) / 100;
        schedule();
        onPick(currentHex());
    });
    slider.addEventListener('change', () => onDone(currentHex()));

    setColor(current);
    return { setColor: setColor };
}

function syncColorPickerTarget() {
    const picker = document.getElementById('ambient-color-picker');
    if (!picker) {
        return;
    }
    const isGlow = activeColorTarget === 'glow';
    const title = document.getElementById('ambient-color-picker-title');
    const titleText = isGlow ? 'Cursor glow color' : 'Top background color';
    if (title && title.textContent !== titleText) {
        title.textContent = titleText;
    }

    const open = !picker.hidden;
    const topButton = document.getElementById('ambient-top-color-button');
    const glowButton = document.getElementById('ambient-glow-color-button');
    if (topButton) {
        topButton.setAttribute('aria-expanded', String(open && !isGlow));
    }
    if (glowButton) {
        glowButton.setAttribute('aria-expanded', String(open && isGlow));
    }
}

function syncTopColorPicker() {
    const picker = document.getElementById('ambient-color-picker');
    if (!picker) {
        return;
    }
    const color = activeColorTarget === 'glow' ? activeGlowColor : activeTopColor;
    syncColorPickerTarget();
    applyActiveColor(color);
    if (!topColorWheel) {
        topColorWheel = buildTopColorWheel(
            picker,
            color,
            (pickedColor) => applyActiveColor(pickedColor, false),
            persistActiveColor
        );
    }
}

function setTopColorPickerOpen(open, returnFocus = false) {
    const picker = document.getElementById('ambient-color-picker');
    if (!picker) {
        return;
    }
    picker.hidden = !open;
    syncColorPickerTarget();
    if (open) {
        syncTopColorPicker();
    } else if (returnFocus) {
        const buttonId = activeColorTarget === 'glow' ? 'ambient-glow-color-button' : 'ambient-top-color-button';
        const button = document.getElementById(buttonId);
        if (button) {
            button.focus();
        }
    }
}

function selectColorTarget(target) {
    const nextTarget = target === 'glow' ? 'glow' : 'top';
    const targetChanged = activeColorTarget !== nextTarget;
    const picker = document.getElementById('ambient-color-picker');
    activeColorTarget = nextTarget;
    setTopColorPickerOpen(picker ? (picker.hidden || targetChanged) : false);
}

function updateNavLayer() {
    const settings = document.getElementById('ambient-settings');
    const mobileMenu = document.getElementById('mobile-menu');
    const open = (settings && !settings.hidden) || (mobileMenu && !mobileMenu.classList.contains('hidden'));
    document.body.classList.toggle('ambient-nav-open', !!open);
}

function closeAmbientSettings() {
    setTopColorPickerOpen(false);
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
    syncGridTriangleControls();
    syncFeatherSizeControl();
    applyTopColor(activeTopColor);
    applyGlowColor(activeGlowColor);
    syncTopColorPicker();
    updateNavLayer();
}

// Put every setting back to its default: clear the stored preferences, then
// re-sync the menu controls and publish the defaults so the ambient layer
// and the next page load follow along.
function resetAmbientSettings() {
    try {
        Object.keys(visualPreferences).forEach((name) => {
            window.localStorage.removeItem(visualPreferences[name].storageKey);
        });
        Object.keys(gridTrianglePreferences).forEach((name) => {
            window.localStorage.removeItem(gridTrianglePreferences[name].storageKey);
        });
        window.localStorage.removeItem(featherSizePreference.storageKey);
        window.localStorage.removeItem(topColorStorageKey);
        window.localStorage.removeItem(glowColorStorageKey);
    } catch (_) {
        // The reset still applies when storage is unavailable.
    }

    Object.keys(visualPreferences).forEach((name) => publishVisualPreference(name, true));

    Object.keys(gridTrianglePreferences).forEach((name) => {
        gridTriangleValues[name] = gridTrianglePreferences[name].defaultValue;
        publishGridTrianglePreference(name);
    });

    featherSizeValue = featherSizeDefault;
    publishFeatherSize();

    activeTopColor = topColorDefault;
    activeGlowColor = glowColorDefault;

    syncAmbientMenu();
}

let lightboxElements = null;
let lightboxReturnFocus = null;

function directLightboxLink(image) {
    const link = image.closest('a[href]');
    if (!link) {
        return null;
    }
    return link.href === (image.currentSrc || image.src) ? link : null;
}

function canOpenLightbox(image) {
    if (!image || image.closest('#ambient-lightbox, #nav-container, #footer-container')) {
        return false;
    }
    const interactive = image.parentElement && image.parentElement.closest('a, button, [role="button"]');
    if (!interactive) {
        return true;
    }
    return interactive.tagName === 'A' && directLightboxLink(image) === interactive;
}

function syncLightboxImages() {
    document.querySelectorAll('body img:not([data-no-lightbox])').forEach((image) => {
        if (!canOpenLightbox(image)) {
            return;
        }
        image.classList.add('ambient-lightbox-trigger');
        if (!image.closest('a[href]')) {
            const label = image.alt.trim();
            image.tabIndex = 0;
            image.setAttribute('role', 'button');
            image.setAttribute('aria-label', `Enlarge image${label ? `: ${label}` : ''}`);
        }
    });
}

function ensureLightbox() {
    if (lightboxElements || !document.body) {
        return lightboxElements;
    }

    const root = document.createElement('div');
    root.id = 'ambient-lightbox';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Image preview');
    root.innerHTML = `
        <div class="ambient-lightbox-panel">
            <button type="button" class="ambient-lightbox-close" data-lightbox-close aria-label="Close image preview">Close</button>
            <img class="ambient-lightbox-image" alt="">
            <p class="ambient-lightbox-caption"></p>
        </div>`;
    document.body.appendChild(root);

    const elements = {
        root: root,
        image: root.querySelector('.ambient-lightbox-image'),
        caption: root.querySelector('.ambient-lightbox-caption'),
        closeButton: root.querySelector('.ambient-lightbox-close')
    };
    root.addEventListener('click', (event) => {
        event.stopPropagation();
        if (event.target === root || event.target.closest('[data-lightbox-close]')) {
            closeLightbox();
        }
    });
    lightboxElements = elements;
    return elements;
}

function openLightbox(image) {
    const elements = ensureLightbox();
    if (!elements) {
        return;
    }

    const active = document.activeElement;
    lightboxReturnFocus = active && active !== document.body ? active : image;
    elements.image.src = image.currentSrc || image.src;
    elements.image.alt = image.alt || '';

    const figure = image.closest('figure');
    const next = image.nextElementSibling;
    const caption = figure ? figure.querySelector('figcaption') : (next && next.tagName === 'P' ? next : null);
    elements.caption.textContent = caption ? caption.textContent.trim() : (image.alt || '');
    elements.root.hidden = false;
    document.body.classList.add('ambient-lightbox-open');
    elements.closeButton.focus({ preventScroll: true });
}

function closeLightbox() {
    if (!lightboxElements || lightboxElements.root.hidden) {
        return false;
    }

    lightboxElements.root.hidden = true;
    lightboxElements.image.removeAttribute('src');
    lightboxElements.image.alt = '';
    lightboxElements.caption.textContent = '';
    document.body.classList.remove('ambient-lightbox-open');

    const returnFocus = lightboxReturnFocus;
    lightboxReturnFocus = null;
    if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === 'function') {
        returnFocus.focus({ preventScroll: true });
    }
    return true;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncLightboxImages, { once: true });
} else {
    syncLightboxImages();
}

// Delegate navigation events because layout.html is loaded asynchronously.
document.addEventListener('input', function (event) {
    if (!event.target || event.target.id !== 'ambient-color-hex') {
        return;
    }
    const color = normalizeHexColor(event.target.value);
    if (color) {
        applyActiveColor(color);
    }
});

document.addEventListener('change', function (event) {
    if (!event.target || event.target.id !== 'ambient-color-hex') {
        return;
    }
    const color = normalizeHexColor(event.target.value);
    if (color) {
        applyActiveColor(color);
        event.target.value = color;
        persistActiveColor(color);
    } else {
        event.target.value = activeColorTarget === 'glow' ? activeGlowColor : activeTopColor;
    }
});

document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const lightboxImage = event.target.closest('body img:not([data-no-lightbox])');
    if (lightboxImage && canOpenLightbox(lightboxImage)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openLightbox(lightboxImage);
        return;
    }

    const settings = document.getElementById('ambient-settings');
    const topColorControl = event.target.closest(
        '#ambient-top-color-button, label[for="ambient-top-color-button"]'
    );
    const glowColorControl = event.target.closest(
        '#ambient-glow-color-button, label[for="ambient-glow-color-button"]'
    );
    if (topColorControl || glowColorControl) {
        event.preventDefault();
        selectColorTarget(glowColorControl ? 'glow' : 'top');
        return;
    }

    if (!event.target.closest('#ambient-color-picker')) {
        setTopColorPickerOpen(false);
    }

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

    const resetButton = event.target.closest('#ambient-reset-button');
    if (resetButton) {
        event.preventDefault();
        resetAmbientSettings();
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

document.addEventListener('input', function (event) {
    if (!event.target) {
        return;
    }
    if (event.target.id === featherSizePreference.inputId) {
        updateFeatherSize(event.target.value);
        return;
    }
    const name = Object.keys(gridTrianglePreferences).find(
        (key) => gridTrianglePreferences[key].inputId === event.target.id
    );
    if (name) {
        updateGridTrianglePreference(name, event.target.value);
    }
});

document.addEventListener('change', function (event) {
    if (!event.target) {
        return;
    }
    if (event.target.id === featherSizePreference.inputId) {
        updateFeatherSize(event.target.value, true);
        return;
    }
    const name = Object.keys(gridTrianglePreferences).find(
        (key) => gridTrianglePreferences[key].inputId === event.target.id
    );
    if (name) {
        updateGridTrianglePreference(name, event.target.value, true);
    }
});

document.addEventListener('keydown', function (event) {
    if (lightboxElements && !lightboxElements.root.hidden) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeLightbox();
        } else if (event.key === 'Tab') {
            event.preventDefault();
            lightboxElements.closeButton.focus({ preventScroll: true });
        }
        return;
    }

    const trigger = event.target instanceof Element
        ? event.target.closest('img.ambient-lightbox-trigger')
        : null;
    if (trigger && !trigger.closest('a[href]') && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        openLightbox(trigger);
        return;
    }

    if (event.key !== 'Escape') {
        return;
    }
    const picker = document.getElementById('ambient-color-picker');
    if (picker && !picker.hidden) {
        setTopColorPickerOpen(false, true);
    } else {
        closeAmbientSettings();
    }
});

const navContainer = document.getElementById('nav-container');
if (navContainer && typeof MutationObserver !== 'undefined') {
    const menuObserver = new MutationObserver(syncAmbientMenu);
    menuObserver.observe(navContainer, { childList: true, subtree: true });
}
applyTopColor(storedTopColor());
applyGlowColor(storedGlowColor());
syncAmbientMenu();
Object.keys(visualPreferences).forEach((name) => publishVisualPreference(name, visualPreference(name)));
Object.keys(gridTriangleValues).forEach((name) => publishGridTrianglePreference(name));
publishFeatherSize();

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
