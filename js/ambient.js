(() => {
    'use strict';

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rainStorageKey = 'portfolio-reverse-rain';
    // CSS pixels: 1cm = 96 / 2.54px. Drops form within 0.75cm of the
    // pointer x; the hover activation margin stays at 0.5cm.
    const navbarDropSpread = 0.75 * 96 / 2.54;
    const navbarHoverMargin = 0.5 * 96 / 2.54;
    const navbarHoverBottomMargin = 5 * 96 / 2.54;
    const navbarDropCooldown = 1.25;
    // A falling drop splashes on the cursor within this radius (0.6cm).
    const cursorSplashRadius = 0.6 * 96 / 2.54;
    const splashGravity = 1200;
    const ambientScriptElement = document.currentScript || document.querySelector('script[data-ambient]');
    const featherSvgUrl = ambientScriptElement && ambientScriptElement.src
        ? new URL('../images/feather.svg', ambientScriptElement.src).href
        : new URL('images/feather.svg', window.location.href).href;
    const featherImage = new Image();
    let featherAmberImage = null;
    let featherImageReady = false;
    const topBackdrop = document.createElement('div');
    const topRays = document.createElement('div');
    const rays = document.createElement('div');
    const canvas = document.createElement('canvas');
    const dripsContainer = document.createElement('div');
    const cursorGlow = document.createElement('div');

    topBackdrop.id = 'ambient-top-backdrop';
    topBackdrop.setAttribute('aria-hidden', 'true');

    topRays.className = 'ambient-top-rays';
    topBackdrop.appendChild(topRays);

    rays.className = 'ambient-rays';
    rays.setAttribute('aria-hidden', 'true');
    rays.innerHTML = '<div class="ambient-ray"></div><div class="ambient-ray ambient-ray-secondary"></div>';

    canvas.id = 'ambient-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    cursorGlow.id = 'ambient-cursor-glow';
    cursorGlow.setAttribute('aria-hidden', 'true');

    dripsContainer.id = 'ambient-drips';
    dripsContainer.setAttribute('aria-hidden', 'true');

    document.body.insertBefore(topBackdrop, document.body.firstChild);
    document.body.insertBefore(rays, topBackdrop.nextSibling);
    document.body.insertBefore(canvas, rays.nextSibling);
    document.body.insertBefore(cursorGlow, canvas.nextSibling);
    document.body.insertBefore(dripsContainer, cursorGlow.nextSibling);

    const context = canvas.getContext('2d');
    let width = window.innerWidth;
    let height = window.innerHeight;
    let feathers = [];
    let animationFrame = null;
    let lastFrame = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let cursorTargetX = -500;
    let cursorTargetY = -500;
    let cursorX = -500;
    let cursorY = -500;
    let pointerActive = false;
    let pointerEnergy = 0;
    let ambientTime = 0;
    let rayCountdown = 7 + Math.random() * 7;
    let raindrops = [];
    let splashes = [];
    let rainCountdown = 0.35;
    let rainEnabled = true;
    let navbarHovered = false;
    let navbarPointerX = 0;

    try {
        rainEnabled = window.localStorage.getItem(rainStorageKey) !== 'false';
    } catch (_) {
        // Storage can be unavailable in private browsing; the visual still works.
    }

    const visualStorageKeys = {
        feathers: 'portfolio-visual-feathers',
        grid: 'portfolio-visual-grid',
        rays: 'portfolio-visual-rays',
        glow: 'portfolio-visual-glow'
    };
    const visualEnabled = { feathers: true, grid: true, rays: true, glow: true };

    try {
        Object.keys(visualStorageKeys).forEach((name) => {
            visualEnabled[name] = window.localStorage.getItem(visualStorageKeys[name]) !== 'false';
        });
    } catch (_) {
        // Storage can be unavailable in private browsing; the visuals still work.
    }

    const gridTriangleStorageKeys = {
        saturation: 'portfolio-grid-triangle-saturation',
        brightness: 'portfolio-grid-triangle-brightness'
    };
    const gridTriangleLevelLimits = {
        saturation: { defaultValue: 2, maxValue: 3 },
        brightness: { defaultValue: 1.1, maxValue: 2 }
    };
    const gridTriangleLevels = { saturation: 2, brightness: 1.1 };
    const gridTriangleBaseColors = {
        amber: [245, 158, 11],
        neutral: [229, 229, 229]
    };
    const gridTriangleFillColors = { amber: '', neutral: '' };

    function storedGridTriangleLevel(name) {
        const limits = gridTriangleLevelLimits[name];
        try {
            const stored = window.localStorage.getItem(gridTriangleStorageKeys[name]);
            const value = stored === null || stored.trim() === '' ? NaN : Number(stored);
            return Number.isFinite(value)
                ? Math.max(0, Math.min(limits.maxValue, value / 100))
                : limits.defaultValue;
        } catch (_) {
            return limits.defaultValue;
        }
    }

    Object.keys(gridTriangleLevels).forEach((name) => {
        gridTriangleLevels[name] = storedGridTriangleLevel(name);
    });

    function syncGridTriangleFillColors() {
        // CSS-style saturate() and brightness() math, limited to triangle fills.
        Object.keys(gridTriangleBaseColors).forEach((name) => {
            const rgb = gridTriangleBaseColors[name];
            const luminance = rgb[0] * 0.213 + rgb[1] * 0.715 + rgb[2] * 0.072;
            gridTriangleFillColors[name] = rgb.map((channel) => {
                const saturated = luminance + (channel - luminance) * gridTriangleLevels.saturation;
                const brightened = saturated * gridTriangleLevels.brightness;
                return Math.max(0, Math.min(255, Math.round(brightened)));
            }).join(', ');
        });
    }

    syncGridTriangleFillColors();

    const featherSizeStorageKey = 'portfolio-feather-size';
    const featherSizeDefaultScale = 1;

    function storedFeatherSizeScale() {
        try {
            const stored = window.localStorage.getItem(featherSizeStorageKey);
            const value = stored === null || stored.trim() === '' ? NaN : Number(stored);
            return Number.isFinite(value) ? Math.max(0.5, Math.min(2, value / 100)) : featherSizeDefaultScale;
        } catch (_) {
            return featherSizeDefaultScale;
        }
    }

    let featherSizeScale = storedFeatherSizeScale();

    function createFeather(randomY = true) {
        const depth = 0.35 + Math.random() * 0.65;

        return {
            baseX: Math.random() * width,
            y: randomY ? Math.random() * height : -30,
            size: 12 + Math.random() * 16 * depth,
            speed: 7 + Math.random() * 9 * depth,
            wind: -2 + Math.random() * 5,
            sway: 8 + Math.random() * 15,
            phase: Math.random() * Math.PI * 2,
            phaseSpeed: 0.35 + Math.random() * 0.45,
            angle: Math.random() * Math.PI * 2,
            rotationSpeed: -0.12 + Math.random() * 0.24,
            alpha: 0.12 + Math.random() * 0.14,
            amber: Math.random() < 0.22,
            depth
        };
    }

    function syncTopBackdrop() {
        const aboutHeading = document.querySelector('#about h2');
        // CV and project pages have no about heading. Give them a comparable
        // lit fall zone so the glass drips and top rays do not disappear
        // against the dark page background after the first 240px.
        const fallbackHeight = Math.max(240, Math.round(height * 0.55));
        if (!aboutHeading) {
            topBackdrop.style.height = `${fallbackHeight}px`;
            return;
        }

        // End the fade just before the first about heading: "Who Am I Exactly?".
        const headingTop = aboutHeading.getBoundingClientRect().top + window.scrollY;
        topBackdrop.style.height = `${Math.max(fallbackHeight, headingTop - 24)}px`;
    }

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        syncTopBackdrop();
        clearRaindrops();
        clearSplashes();
        rainCountdown = 0.35;
        syncRainVisibility();

        const count = width < 640 ? 5 : width < 1200 ? 8 : 11;
        feathers = Array.from({ length: count }, () => createFeather());
        draw();
    }

    function shiftRays() {
        const shiftX = (Math.random() - 0.5) * Math.min(width * 0.16, 200);
        const shiftY = (Math.random() - 0.5) * Math.min(height * 0.16, 150);
        const angle = (Math.random() - 0.5) * 5;

        rays.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0) rotate(${angle}deg)`;
        rays.style.opacity = (0.78 + Math.random() * 0.22).toFixed(2);
    }

    function gridHash(column, row, orientation) {
        const value = Math.sin(column * 12.9898 + row * 78.233 + orientation * 37.719) * 43758.5453;
        return value - Math.floor(value);
    }

    function drawAxonometricGrid() {
        if (!visualEnabled.grid || !pointerActive || motionQuery.matches) {
            return;
        }

        const radius = Math.min(230, Math.max(150, width * 0.16));
        // Cell size in pixels; the triangles scale with the cells.
        const size = width < 640 ? 20 : 26;
        const rowHeight = size * Math.sqrt(3) / 2;
        const centerX = cursorTargetX;
        const centerY = cursorTargetY;
        const left = centerX - radius;
        const right = centerX + radius;
        const top = centerY - radius;
        const bottom = centerY + radius;
        const firstRow = Math.floor(top / rowHeight) - 1;
        const lastRow = Math.ceil(bottom / rowHeight) + 1;
        const rows = [];

        for (let row = firstRow; row <= lastRow; row += 1) {
            const offset = Math.abs(row % 2) * size / 2;
            rows.push({
                index: row,
                y: row * rowHeight,
                offset,
                firstColumn: Math.floor((left - offset) / size) - 1,
                lastColumn: Math.ceil((right - offset) / size) + 1
            });
        }

        const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        const lineAlpha = 0.018 + pointerEnergy * 0.028;
        gradient.addColorStop(0, `rgba(229, 229, 229, ${lineAlpha})`);
        gradient.addColorStop(0.55, `rgba(229, 229, 229, ${lineAlpha * 0.55})`);
        gradient.addColorStop(1, 'rgba(229, 229, 229, 0)');

        function paintTriangle(ax, ay, bx, by, cx, cy, hash) {
            const triangleX = (ax + bx + cx) / 3;
            const triangleY = (ay + by + cy) / 3;
            const distance = Math.hypot(triangleX - centerX, triangleY - centerY);

            if (distance >= radius || hash < 0.78) {
                return;
            }

            const falloff = 1 - distance / radius;
            const shimmer = 0.5 + 0.5 * Math.sin(ambientTime * 2.8 + hash * 24);
            const alpha = pointerEnergy * 0.085 * falloff * falloff * (0.2 + shimmer * 0.8);

            if (alpha < 0.004) {
                return;
            }

            context.beginPath();
            context.moveTo(ax, ay);
            context.lineTo(bx, by);
            context.lineTo(cx, cy);
            context.closePath();
            const amber = hash > 0.92;
            context.fillStyle = amber
                ? `rgba(${gridTriangleFillColors.amber}, ${alpha})`
                : `rgba(${gridTriangleFillColors.neutral}, ${alpha * 0.7})`;
            context.fill();
        }

        context.save();
        context.beginPath();

        rows.forEach((gridRow) => {
            const rowStartX = gridRow.firstColumn * size + gridRow.offset;
            const rowEndX = gridRow.lastColumn * size + gridRow.offset;
            context.moveTo(rowStartX, gridRow.y);
            context.lineTo(rowEndX, gridRow.y);

            for (let column = gridRow.firstColumn; column <= gridRow.lastColumn; column += 1) {
                const x = column * size + gridRow.offset;
                context.moveTo(x, gridRow.y);
                context.lineTo(x - size / 2, gridRow.y + rowHeight);
                context.moveTo(x, gridRow.y);
                context.lineTo(x + size / 2, gridRow.y + rowHeight);
            }
        });

        context.strokeStyle = gradient;
        context.lineWidth = 0.6;
        context.stroke();

        if (pointerEnergy > 0.01) {
            rows.forEach((gridRow) => {
                for (let column = gridRow.firstColumn; column <= gridRow.lastColumn; column += 1) {
                    const x = column * size + gridRow.offset;
                    const y = gridRow.y;
                    const leftBottomX = x - size / 2;
                    const rightBottomX = x + size / 2;
                    const bottomY = y + rowHeight;

                    paintTriangle(x, y, x + size, y, rightBottomX, bottomY,
                        gridHash(column, gridRow.index, 0));
                    paintTriangle(x, y, leftBottomX, bottomY, rightBottomX, bottomY,
                        gridHash(column, gridRow.index, 1));
                }
            });
        }

        context.restore();
    }

    function loadFeatherImage() {
        featherImage.addEventListener('load', () => {
            const tintCanvas = document.createElement('canvas');
            tintCanvas.width = 120;
            tintCanvas.height = 250;
            const tintContext = tintCanvas.getContext('2d');
            if (tintContext) {
                tintContext.drawImage(featherImage, 0, 0, 120, 250);
                tintContext.globalCompositeOperation = 'source-in';
                tintContext.fillStyle = '#ca8a04';
                tintContext.fillRect(0, 0, 120, 250);
                featherAmberImage = tintCanvas;
            }
            featherImageReady = true;
            draw();
        });
        featherImage.addEventListener('error', () => {
            featherImageReady = false;
            featherAmberImage = null;
        });
        featherImage.src = featherSvgUrl;
    }

    function drawFeather(feather) {
        if (!featherImageReady) {
            return;
        }
        const x = feather.baseX + Math.sin(feather.phase) * feather.sway + pointerX * 18 * feather.depth;
        const y = feather.y + pointerY * 12 * feather.depth;
        const scale = feather.size / 32 * featherSizeScale;
        const image = feather.amber && featherAmberImage ? featherAmberImage : featherImage;

        context.save();
        context.translate(x, y);
        context.rotate(feather.angle + Math.sin(feather.phase) * 0.2);
        context.scale(scale, scale);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        // Keep the same alpha peak as the original canvas feather.
        context.globalAlpha = Math.min(1, feather.alpha * 1.35);
        context.drawImage(image, -12, -25, 24, 50);
        context.restore();
    }

    function syncRainVisibility() {
        dripsContainer.hidden = !rainEnabled || motionQuery.matches;
    }

    function syncVisualLayers() {
        topRays.style.display = visualEnabled.rays ? '' : 'none';
        rays.style.display = visualEnabled.rays ? '' : 'none';
        cursorGlow.style.display = visualEnabled.glow ? '' : 'none';
        document.documentElement.classList.toggle('ambient-rays-disabled', !visualEnabled.rays);
    }

    function navbarEdgeY() {
        const nav = document.querySelector('#nav-container nav');
        if (!nav) {
            return 72;
        }
        const rect = nav.getBoundingClientRect();
        return rect.bottom > 0 ? rect.bottom : 72;
    }

    function updateNavbarHover(event) {
        const nav = document.querySelector('#nav-container nav');
        if (!nav || event.pointerType === 'touch') {
            navbarHovered = false;
            return;
        }

        const rect = nav.getBoundingClientRect();
        const hovered = event.clientX >= rect.left - navbarHoverMargin &&
            event.clientX <= rect.right + navbarHoverMargin &&
            event.clientY >= rect.top - navbarHoverMargin &&
            event.clientY <= rect.bottom + navbarHoverBottomMargin;

        if (hovered && !navbarHovered) {
            rainCountdown = 0;
        }
        navbarHovered = hovered;
        if (hovered) {
            navbarPointerX = event.clientX;
        }
    }

    function attachDropElements(drop) {
        if (!dripsContainer) {
            return;
        }
        drop.el = document.createElement('div');
        drop.el.className = 'ambient-drip';
        drop.el.style.width = `${drop.size * 4}px`;
        drop.el.style.height = `${drop.size * 4.5}px`;
        drop.el.style.opacity = '0';
        dripsContainer.appendChild(drop.el);
    }

    function removeDropElements(drop) {
        if (drop.el) {
            drop.el.remove();
        }
    }

    function clearRaindrops() {
        raindrops.forEach(removeDropElements);
        raindrops = [];
    }

    function clearSplashes() {
        splashes.forEach((particle) => particle.el.remove());
        splashes = [];
    }

    // A fast, showy splash: a burst of small glass droplets fans out over
    // the whole upper hemisphere, gravity pulls them back down, and they
    // fade to opacity 0 within half a second.
    function spawnSplash(x, y) {
        const count = 9 + Math.floor(Math.random() * 5);
        for (let index = 0; index < count; index += 1) {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI;
            const speed = 60 + Math.random() * 160;
            const size = 2 + Math.random() * 3;
            const particle = {
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size,
                age: 0,
                lifetime: 0.28 + Math.random() * 0.22,
                el: document.createElement('div')
            };
            particle.el.className = 'ambient-drip ambient-splash-drop';
            particle.el.style.width = `${size * 2}px`;
            particle.el.style.height = `${size * 2}px`;
            particle.el.style.opacity = '1';
            particle.el.style.transform = `translate(${x - size}px, ${y - size}px)`;
            dripsContainer.appendChild(particle.el);
            splashes.push(particle);
        }
    }

    function updateSplashes(delta) {
        for (let index = splashes.length - 1; index >= 0; index -= 1) {
            const particle = splashes[index];
            particle.age += delta;
            if (particle.age >= particle.lifetime) {
                particle.el.remove();
                splashes.splice(index, 1);
                continue;
            }
            particle.vy += splashGravity * delta;
            particle.x += particle.vx * delta;
            particle.y += particle.vy * delta;
            const t = particle.age / particle.lifetime;
            particle.el.style.opacity = String(Math.pow(1 - t, 2));
            particle.el.style.transform =
                `translate(${particle.x - particle.size}px, ${particle.y - particle.size}px)`;
        }
    }

    function smoothstep(t) {
        const clamped = Math.max(0, Math.min(1, t));
        return clamped * clamped * (3 - 2 * clamped);
    }

    // Bezier path builders in the element's local coordinates, where the
    // navbar's bottom edge is y = 0. Smooth curves, no polygon faceting.
    function attachedPath(cx, attachW, by, rx, ry) {
        const neckH = Math.max(0, by - ry);
        return `M ${cx - attachW / 2} 0 ` +
            `C ${cx - attachW / 2} ${neckH * 0.55}, ${cx - rx * 1.02} ${by - ry * 0.75}, ${cx - rx} ${by} ` +
            `C ${cx - rx} ${by + ry * 0.6}, ${cx - rx * 0.5} ${by + ry}, ${cx} ${by + ry} ` +
            `C ${cx + rx * 0.5} ${by + ry}, ${cx + rx} ${by + ry * 0.6}, ${cx + rx} ${by} ` +
            `C ${cx + rx * 1.02} ${by - ry * 0.75}, ${cx + attachW / 2} ${neckH * 0.55}, ${cx + attachW / 2} 0 Z`;
    }

    function teardropPath(cx, topY, w, h) {
        return `M ${cx} ${topY} ` +
            `C ${cx + w * 0.5} ${topY + h * 0.16}, ${cx + w} ${topY + h * 0.4}, ${cx + w * 0.94} ${topY + h * 0.66} ` +
            `C ${cx + w * 0.88} ${topY + h * 0.9}, ${cx + w * 0.44} ${topY + h}, ${cx} ${topY + h} ` +
            `C ${cx - w * 0.44} ${topY + h}, ${cx - w * 0.88} ${topY + h * 0.9}, ${cx - w * 0.94} ${topY + h * 0.66} ` +
            `C ${cx - w} ${topY + h * 0.4}, ${cx - w * 0.5} ${topY + h * 0.16}, ${cx} ${topY} Z`;
    }

    // Fall-phase kinematics: normalized progress f, the drop's center x,
    // and its offset below the navbar edge. Shared by drip positioning
    // and the cursor splash check.
    function fallPosition(drop, age) {
        const f = (age - drop.growDuration - drop.neckDuration) / drop.fallDuration;
        const eased = 0.5 * f + 0.5 * f * f;
        return {
            f,
            cx: drop.x + drop.drift * f + Math.sin(f * 7 + drop.phase) * drop.size * 0.15,
            offsetY: drop.fallDistance * eased
        };
    }

    function positionDrip(drop) {
        if (!drop.el) {
            return;
        }
        const edgeY = navbarEdgeY();
        const size = drop.size;
        const total = drop.growDuration + drop.neckDuration + drop.fallDuration;
        const age = Math.max(0, Math.min(total, drop.age));
        const boxW = size * 4;
        const cxLocal = boxW / 2;
        let cx = drop.x;
        let offsetY = 0;
        let opacity = 1;
        let d;

        if (age < drop.growDuration) {
            // A wide, shallow bulge grows monotonically from the edge.
            const g = smoothstep(age / drop.growDuration);
            d = attachedPath(cxLocal, 3.4 * size * g, size * 0.55 * g,
                size * (0.5 + 0.5 * g), size * 0.55 * g);
            opacity = Math.min(1, age * 8);
        } else if (age < drop.growDuration + drop.neckDuration) {
            // The neck forms and thins; the bulb only moves downward.
            const n = smoothstep((age - drop.growDuration) / drop.neckDuration);
            d = attachedPath(cxLocal,
                3.4 * size + (0.3 * size - 3.4 * size) * n,
                size * (0.55 + 1.5 * n),
                size, size * (0.55 + 0.45 * n));
        } else {
            // Pinch-off: the teardrop detaches and only moves down.
            const fall = fallPosition(drop, age);
            const f = fall.f;
            const relax = smoothstep(Math.min(1, f * 2));
            cx = fall.cx;
            offsetY = fall.offsetY;
            opacity = Math.pow(1 - f, 1.4);
            d = teardropPath(cxLocal, size * 1.05,
                size * (0.95 - 0.05 * relax),
                size * (2.0 - 0.3 * relax) + f * size * 0.3);
        }

        drop.el.style.opacity = String(opacity);
        drop.el.style.clipPath = `path('${d}')`;
        drop.el.style.transform = `translate(${cx - boxW / 2}px, ${edgeY + offsetY}px)`;
    }

    function createRaindrop(x, fromNavbar = false) {
        return {
            x: typeof x === 'number' ? x : 20 + Math.random() * Math.max(1, width - 40),
            fromNavbar,
            age: 0,
            growDuration: 0.6 + Math.random() * 0.3,
            neckDuration: 0.6 + Math.random() * 0.3,
            fallDuration: 0.9 + Math.random() * 0.5,
            fallDistance: height * (0.3 + Math.random() * 0.3),
            size: 5 + Math.random() * 4,
            drift: (Math.random() - 0.5) * 20,
            phase: Math.random() * Math.PI * 2,
            el: null
        };
    }

    function createNavbarRaindrop() {
        const recentDrops = raindrops.filter((drop) => (
            drop.fromNavbar && drop.age < navbarDropCooldown
        ));

        // The element width is size * 4; keep that whole zone clear for 1.25s.
        for (let attempt = 0; attempt < 12; attempt += 1) {
            const offset = (Math.random() * 2 - 1) * navbarDropSpread;
            const x = Math.max(0, Math.min(width, navbarPointerX + offset));
            const overlaps = recentDrops.some((drop) => (
                Math.abs(x - drop.x) < drop.size * 4
            ));
            if (!overlaps) {
                return createRaindrop(x, true);
            }
        }
        return null;
    }

    function setRainEnabled(enabled) {
        rainEnabled = !!enabled;
        clearRaindrops();
        clearSplashes();
        rainCountdown = 0.35;
        syncRainVisibility();
    }

    // Glass water drips in the navbar's own material (same tint and same
    // backdrop blur, no border, no drawn reflections). A wide bulge grows
    // from the edge, a neck forms and thins until pinch-off, then a
    // teardrop falls straight down while fading to opacity 0. All motion
    // is monotonic downward: no bounce, no upward movement. A falling
    // drop that reaches the cursor splashes there and is removed.
    function updateRain(delta) {
        if (!rainEnabled || motionQuery.matches) {
            return;
        }

        rainCountdown -= delta;
        if (rainCountdown <= 0 && raindrops.length < 6) {
            const drop = navbarHovered ? createNavbarRaindrop() : createRaindrop();
            if (drop) {
                attachDropElements(drop);
                raindrops.push(drop);
                rainCountdown = navbarHovered
                    ? 0.8 + Math.random() * 0.45
                    : 0.65 + Math.random() * 0.85;
            } else {
                rainCountdown = 0.1;
            }
        }

        for (let index = raindrops.length - 1; index >= 0; index -= 1) {
            const drop = raindrops[index];
            drop.age += delta;
            if (drop.age >= drop.growDuration + drop.neckDuration + drop.fallDuration) {
                removeDropElements(drop);
                raindrops.splice(index, 1);
                continue;
            }

            // A falling drop that reaches the cursor splashes on it and is
            // gone; drops that miss keep falling and fading as before.
            // Near the end of the fall the drop has already faded out, so
            // it can no longer splash.
            if (pointerActive && drop.age > drop.growDuration + drop.neckDuration) {
                const fall = fallPosition(drop, drop.age);
                if (fall.f < 0.75) {
                    const dropY = navbarEdgeY() + fall.offsetY + drop.size * 2;
                    const dx = fall.cx - cursorTargetX;
                    const dy = dropY - cursorTargetY;
                    if (dx * dx + dy * dy <= cursorSplashRadius * cursorSplashRadius) {
                        // The splash erupts where the drop ends: near the
                        // cursor, but not snapped to its center.
                        spawnSplash(fall.cx, dropY);
                        removeDropElements(drop);
                        raindrops.splice(index, 1);
                    }
                }
            }
        }

        updateSplashes(delta);
    }

    function draw() {
        if (!context) {
            return;
        }

        context.clearRect(0, 0, width, height);
        drawAxonometricGrid();
        if (visualEnabled.feathers) {
            feathers.forEach(drawFeather);
        }
        if (rainEnabled && !motionQuery.matches) {
            raindrops.forEach(positionDrip);
        }
    }

    function update(delta) {
        pointerX += (pointerTargetX - pointerX) * 0.025;
        pointerY += (pointerTargetY - pointerY) * 0.025;
        cursorX += (cursorTargetX - cursorX) * 0.6;
        cursorY += (cursorTargetY - cursorY) * 0.6;
        cursorGlow.style.transform = `translate3d(${cursorX - 240}px, ${cursorY - 240}px, 0)`;

        ambientTime += delta;
        pointerEnergy = Math.max(0, pointerEnergy - delta * 0.85);
        rayCountdown -= delta;

        if (rayCountdown <= 0) {
            shiftRays();
            rayCountdown = 9 + Math.random() * 8;
        }

        updateRain(delta);

        feathers.forEach((feather, index) => {
            feather.phase += delta * feather.phaseSpeed;
            feather.angle += delta * feather.rotationSpeed;
            feather.baseX += delta * feather.wind;
            feather.y += delta * feather.speed;

            if (feather.y > height + 35 || feather.baseX < -60 || feather.baseX > width + 60) {
                feathers[index] = createFeather(false);
                feathers[index].baseX = Math.random() * width;
            }
        });
    }

    function tick(now) {
        animationFrame = window.requestAnimationFrame(tick);

        if (now - lastFrame < 1000 / 30) {
            return;
        }

        const delta = Math.min((now - lastFrame) / 1000, 0.1);
        lastFrame = now;
        update(delta);
        draw();
    }

    function stop() {
        if (animationFrame !== null) {
            window.cancelAnimationFrame(animationFrame);
            animationFrame = null;
        }
    }

    function start() {
        if (motionQuery.matches || animationFrame !== null || document.hidden || !context) {
            return;
        }

        lastFrame = performance.now();
        animationFrame = window.requestAnimationFrame(tick);
    }

    function applyMotionPreference() {
        if (motionQuery.matches) {
            stop();
            pointerX = 0;
            pointerY = 0;
            pointerActive = false;
            pointerEnergy = 0;
            rays.style.transform = '';
            rays.style.opacity = '';
            rayCountdown = 7 + Math.random() * 7;
            clearRaindrops();
            clearSplashes();
            syncRainVisibility();
            draw();
        } else {
            syncRainVisibility();
            start();
        }
    }

    function deactivatePointer() {
        pointerActive = false;
        pointerEnergy = 0;
        navbarHovered = false;
        draw();
    }

    function initReveals() {
        if (motionQuery.matches || !('IntersectionObserver' in window)) {
            return;
        }

        const elements = document.querySelectorAll(
            '#about h2, #projects h2, #projects .grid > div, #skills h2, #skills .grid > div'
        );

        elements.forEach((element, index) => {
            element.classList.add('ambient-reveal');
            element.style.setProperty('--ambient-delay', `${(index % 3) * 70}ms`);
        });

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) {
                    return;
                }

                const element = entry.target;
                const delay = Number.parseFloat(element.style.getPropertyValue('--ambient-delay')) || 0;
                element.classList.add('is-visible');
                observer.unobserve(element);

                window.setTimeout(() => {
                    element.classList.remove('ambient-reveal', 'is-visible');
                    element.style.removeProperty('--ambient-delay');
                }, 800 + delay);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px' });

        elements.forEach((element) => observer.observe(element));
    }

    if (context) {
        loadFeatherImage();
        resize();
        syncVisualLayers();
        applyMotionPreference();

        window.addEventListener('load', syncTopBackdrop, { once: true });
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(syncTopBackdrop);
        }

        window.addEventListener('portfolio:rainchange', (event) => {
            setRainEnabled(!!(event.detail && event.detail.enabled));
        });

        window.addEventListener('portfolio:visualchange', (event) => {
            const detail = event.detail || {};
            if (!(detail.name in visualEnabled)) {
                return;
            }
            visualEnabled[detail.name] = !!detail.enabled;
            syncVisualLayers();
            draw();
        });

        window.addEventListener('portfolio:gridtrianglechange', (event) => {
            const detail = event.detail || {};
            if (!(detail.name in gridTriangleLevels) || !Number.isFinite(detail.value)) {
                return;
            }
            const limits = gridTriangleLevelLimits[detail.name];
            gridTriangleLevels[detail.name] = Math.max(0, Math.min(limits.maxValue, detail.value));
            syncGridTriangleFillColors();
            draw();
        });

        window.addEventListener('portfolio:feathersizechange', (event) => {
            const detail = event.detail || {};
            if (!Number.isFinite(detail.scale)) {
                return;
            }
            featherSizeScale = Math.max(0.5, Math.min(2, detail.scale));
            draw();
        });

        let resizeTimer;
        window.addEventListener('resize', () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 150);
        }, { passive: true });

        window.addEventListener('pointermove', (event) => {
            updateNavbarHover(event);
            if (event.pointerType === 'touch') {
                deactivatePointer();
                return;
            }

            const movement = Math.hypot(event.clientX - cursorTargetX, event.clientY - cursorTargetY);
            pointerActive = true;
            pointerEnergy = Math.min(1, pointerEnergy + 0.08 + movement / 160);
            pointerTargetX = (event.clientX / width - 0.5) * 2;
            pointerTargetY = (event.clientY / height - 0.5) * 2;
            cursorTargetX = event.clientX;
            cursorTargetY = event.clientY;
        }, { passive: true });

        document.addEventListener('pointerover', updateNavbarHover, { passive: true });
        document.addEventListener('pointerout', updateNavbarHover, { passive: true });
        document.addEventListener('pointerleave', deactivatePointer);
        window.addEventListener('blur', deactivatePointer);

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                deactivatePointer();
                stop();
            } else {
                start();
            }
        });

        if (typeof motionQuery.addEventListener === 'function') {
            motionQuery.addEventListener('change', applyMotionPreference);
        }
    } else {
        canvas.remove();
        dripsContainer.remove();
        topBackdrop.remove();
        rays.remove();
        cursorGlow.remove();
    }

    initReveals();
})();
