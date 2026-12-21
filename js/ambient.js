(() => {
    'use strict';

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rainStorageKey = 'portfolio-reverse-rain';
    const rays = document.createElement('div');
    const canvas = document.createElement('canvas');
    const dripCanvas = document.createElement('canvas');
    const cursorGlow = document.createElement('div');

    rays.className = 'ambient-rays';
    rays.setAttribute('aria-hidden', 'true');
    rays.innerHTML = '<div class="ambient-ray"></div><div class="ambient-ray ambient-ray-secondary"></div>';

    canvas.id = 'ambient-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    cursorGlow.id = 'ambient-cursor-glow';
    cursorGlow.setAttribute('aria-hidden', 'true');

    dripCanvas.id = 'ambient-drip-canvas';
    dripCanvas.setAttribute('aria-hidden', 'true');

    document.body.insertBefore(rays, document.body.firstChild);
    document.body.insertBefore(canvas, rays.nextSibling);
    document.body.insertBefore(cursorGlow, canvas.nextSibling);
    document.body.insertBefore(dripCanvas, cursorGlow.nextSibling);

    const context = canvas.getContext('2d');
    const dripContext = dripCanvas.getContext('2d');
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
    let rainCountdown = 0.35;
    let rainEnabled = true;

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

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        dripCanvas.width = canvas.width;
        dripCanvas.height = canvas.height;
        dripCanvas.style.width = `${width}px`;
        dripCanvas.style.height = `${height}px`;
        if (dripContext) {
            dripContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        }

        clearRaindrops();
        rainCountdown = 0.35;
        syncRainVisibility();

        const count = width < 640 ? 5 : width < 1200 ? 8 : 11;
        feathers = Array.from({ length: count }, () => createFeather());
        draw();
    }

    function shiftRays() {
        const shiftX = (Math.random() - 0.5) * Math.min(width * 0.12, 160);
        const shiftY = (Math.random() - 0.5) * Math.min(height * 0.12, 120);
        const angle = (Math.random() - 0.5) * 4;

        rays.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0) rotate(${angle}deg)`;
        rays.style.opacity = (0.72 + Math.random() * 0.28).toFixed(2);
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
            context.fillStyle = hash > 0.92
                ? `rgba(245, 158, 11, ${alpha})`
                : `rgba(229, 229, 229, ${alpha * 0.7})`;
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

    function drawFeather(feather) {
        const x = feather.baseX + Math.sin(feather.phase) * feather.sway + pointerX * 18 * feather.depth;
        const y = feather.y + pointerY * 12 * feather.depth;
        const scale = feather.size / 32;
        const color = feather.amber ? '202, 138, 4' : '229, 229, 229';

        context.save();
        context.translate(x, y);
        context.rotate(feather.angle + Math.sin(feather.phase) * 0.2);
        context.scale(scale, scale);
        context.lineCap = 'round';
        context.lineJoin = 'round';

        // A diagonal quill and an open, asymmetric vane read as a feather.
        context.beginPath();
        context.moveTo(3.13, 9.62);
        context.quadraticCurveTo(2.25, 10.5, 1.01, 10.5);
        context.lineTo(-10.5, 10.5);
        context.lineTo(-10.5, -1.01);
        context.quadraticCurveTo(-10.5, -2.4, -9.62, -3.13);
        context.lineTo(-0.38, -12.38);
        context.bezierCurveTo(1.8, -16.5, 10.05, -16.8, 12.36, -9);
        context.bezierCurveTo(13.5, -6, 13.2, -2.25, 12.36, 0.36);
        context.closePath();

        const fill = context.createLinearGradient(-12, -16, 12, 14);
        fill.addColorStop(0, `rgba(${color}, ${feather.alpha * 0.32})`);
        fill.addColorStop(0.55, `rgba(${color}, ${feather.alpha * 0.14})`);
        fill.addColorStop(1, `rgba(${color}, ${feather.alpha * 0.04})`);
        context.fillStyle = fill;
        context.fill();
        context.strokeStyle = `rgba(${color}, ${feather.alpha * 0.8})`;
        context.lineWidth = 0.55;
        context.stroke();

        // The exposed quill extends beyond the vane, unlike a leaf stem.
        context.beginPath();
        context.moveTo(-15, 15);
        context.quadraticCurveTo(-5.25, 3.75, 6, -6);
        context.strokeStyle = `rgba(${color}, ${feather.alpha * 1.35})`;
        context.lineWidth = 0.8;
        context.stroke();

        // Three fine barbs keep the silhouette simple at ambient sizes.
        context.beginPath();
        context.moveTo(-8.7, 9);
        context.lineTo(1.8, 9);
        context.moveTo(-4.5, 4.5);
        context.lineTo(8.23, 4.5);
        context.moveTo(0, 0);
        context.lineTo(10.8, 0);
        context.strokeStyle = `rgba(${color}, ${feather.alpha * 0.95})`;
        context.lineWidth = 0.5;
        context.stroke();

        context.restore();
    }

    function syncRainVisibility() {
        dripCanvas.hidden = !rainEnabled || motionQuery.matches || !dripContext;
    }

    function syncVisualLayers() {
        rays.style.display = visualEnabled.rays ? '' : 'none';
        cursorGlow.style.display = visualEnabled.glow ? '' : 'none';
    }

    function navbarEdgeY() {
        const nav = document.querySelector('#nav-container nav');
        if (!nav) {
            return 72;
        }
        const rect = nav.getBoundingClientRect();
        return rect.bottom > 0 ? rect.bottom : 72;
    }

    function clearRaindrops() {
        raindrops = [];
    }

    function smoothstep(t) {
        const clamped = Math.max(0, Math.min(1, t));
        return clamped * clamped * (3 - 2 * clamped);
    }

    function traceAttached(ctx, cx, edgeY, attachW, bx, by, rx, ry, closeTop) {
        const neckH = Math.max(0, by - ry - edgeY);
        ctx.beginPath();
        ctx.moveTo(cx - attachW / 2, edgeY);
        ctx.bezierCurveTo(
            cx - attachW / 2, edgeY + neckH * 0.55,
            cx - rx * 1.02, by - ry * 0.75,
            cx - rx, by
        );
        ctx.bezierCurveTo(cx - rx, by + ry * 0.6, cx - rx * 0.5, by + ry, cx, by + ry);
        ctx.bezierCurveTo(cx + rx * 0.5, by + ry, cx + rx, by + ry * 0.6, cx + rx, by);
        ctx.bezierCurveTo(
            cx + rx * 1.02, by - ry * 0.75,
            cx + attachW / 2, edgeY + neckH * 0.55,
            cx + attachW / 2, edgeY
        );
        if (closeTop) {
            ctx.closePath();
        }
    }

    function traceTeardrop(ctx, cx, topY, w, h) {
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.bezierCurveTo(cx + w * 0.5, topY + h * 0.16, cx + w, topY + h * 0.4, cx + w * 0.94, topY + h * 0.66);
        ctx.bezierCurveTo(cx + w * 0.88, topY + h * 0.9, cx + w * 0.44, topY + h, cx, topY + h);
        ctx.bezierCurveTo(cx - w * 0.44, topY + h, cx - w * 0.88, topY + h * 0.9, cx - w * 0.94, topY + h * 0.66);
        ctx.bezierCurveTo(cx - w, topY + h * 0.4, cx - w * 0.5, topY + h * 0.16, cx, topY);
        ctx.closePath();
    }

    function paintAttachedDrop(ctx, cx, edgeY, attachW, bx, by, rx, ry, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;

        // Body: exact navbar tint at the edge, deepening toward the bulb.
        traceAttached(ctx, cx, edgeY, attachW, bx, by, rx, ry, true);
        const body = ctx.createLinearGradient(cx, edgeY, cx, by + ry);
        body.addColorStop(0, 'rgba(23, 23, 23, 0.30)');
        body.addColorStop(0.55, 'rgba(20, 20, 26, 0.38)');
        body.addColorStop(1, 'rgba(10, 10, 15, 0.48)');
        ctx.fillStyle = body;
        ctx.fill();

        // Rim light along sides and bottom only, so the top stays seamless.
        traceAttached(ctx, cx, edgeY, attachW, bx, by, rx, ry, false);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Specular highlight on the bulb.
        ctx.beginPath();
        ctx.ellipse(bx - rx * 0.38, by - ry * 0.42, Math.max(0.6, rx * 0.2), Math.max(0.8, ry * 0.3), -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
        ctx.shadowBlur = 4;
        ctx.fill();
        ctx.restore();
    }

    function paintFallingDrop(ctx, cx, topY, w, h, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        traceTeardrop(ctx, cx, topY, w, h);

        const body = ctx.createLinearGradient(cx, topY, cx, topY + h);
        body.addColorStop(0, 'rgba(45, 45, 55, 0.5)');
        body.addColorStop(0.45, 'rgba(23, 23, 23, 0.36)');
        body.addColorStop(1, 'rgba(10, 10, 15, 0.5)');
        ctx.fillStyle = body;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(cx - w * 0.34, topY + h * 0.42, Math.max(0.6, w * 0.18), Math.max(0.8, h * 0.1), -0.45, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
        ctx.shadowBlur = 4;
        ctx.fill();
        ctx.restore();
    }

    function renderDrip(drop) {
        if (!dripContext) {
            return;
        }
        const ctx = dripContext;
        const edgeY = navbarEdgeY();
        const size = drop.size;
        const total = drop.growDuration + drop.neckDuration + drop.fallDuration;
        const age = Math.max(0, Math.min(total, drop.age));

        if (age < drop.growDuration) {
            // A wide, shallow bulge grows out of the navbar's bottom edge.
            const g = smoothstep(age / drop.growDuration);
            paintAttachedDrop(ctx, drop.x, edgeY, 2.6 * size * g, drop.x,
                edgeY + size * 0.55 * g, size * (0.5 + 0.5 * g), size * 0.55 * g,
                Math.min(1, age * 8));
        } else if (age < drop.growDuration + drop.neckDuration) {
            // The bulge elongates, a neck forms and thins, the bulb hangs compact.
            const n = smoothstep((age - drop.growDuration) / drop.neckDuration);
            const rx = size * (1 + 0.15 * Math.sin(n * Math.PI));
            paintAttachedDrop(ctx, drop.x, edgeY,
                2.6 * size + (0.3 * size - 2.6 * size) * n,
                drop.x,
                edgeY + size * (0.55 + 1.9 * Math.sin(n * Math.PI * 0.8)),
                rx, rx * (0.55 + 0.45 * n), 1);
        } else {
            // Pinch-off: a shaded teardrop detaches, wobbles and falls.
            const f = (age - drop.growDuration - drop.neckDuration) / drop.fallDuration;
            const relax = smoothstep(Math.min(1, f * 2));
            const eased = 0.5 * f + 0.5 * f * f;
            paintFallingDrop(ctx,
                drop.x + drop.drift * f + Math.sin(f * 7 + drop.phase) * size * 0.15,
                edgeY + size * 0.67 + drop.fallDistance * eased,
                size * (0.95 - 0.05 * relax),
                size * (2.0 - 0.3 * relax) + f * size * 0.3,
                Math.pow(1 - f, 1.4));
        }
    }

    function createRaindrop() {
        return {
            x: 20 + Math.random() * Math.max(1, width - 40),
            age: 0,
            growDuration: 0.5 + Math.random() * 0.3,
            neckDuration: 0.5 + Math.random() * 0.3,
            fallDuration: 0.9 + Math.random() * 0.5,
            fallDistance: height * (0.3 + Math.random() * 0.3),
            size: 5 + Math.random() * 4,
            drift: (Math.random() - 0.5) * 20,
            phase: Math.random() * Math.PI * 2
        };
    }

    function setRainEnabled(enabled) {
        rainEnabled = !!enabled;
        clearRaindrops();
        rainCountdown = 0.35;
        syncRainVisibility();
    }

    // Custom canvas water drips: a bulge grows from the navbar's bottom
    // edge, a neck forms and thins until pinch-off, then a shaded
    // teardrop wobbles and falls while fading to opacity 0. Drawn with
    // bezier curves, gradient body, rim light and specular highlight.
    function updateRain(delta) {
        if (!rainEnabled || motionQuery.matches || !dripContext) {
            return;
        }

        rainCountdown -= delta;
        if (rainCountdown <= 0 && raindrops.length < 6) {
            raindrops.push(createRaindrop());
            rainCountdown = 0.65 + Math.random() * 0.85;
        }

        for (let index = raindrops.length - 1; index >= 0; index -= 1) {
            const drop = raindrops[index];
            drop.age += delta;
            if (drop.age >= drop.growDuration + drop.neckDuration + drop.fallDuration) {
                raindrops.splice(index, 1);
            }
        }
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
        if (dripContext) {
            dripContext.clearRect(0, 0, width, height);
            if (rainEnabled && !motionQuery.matches) {
                raindrops.forEach(renderDrip);
            }
        }
    }

    function update(delta) {
        pointerX += (pointerTargetX - pointerX) * 0.025;
        pointerY += (pointerTargetY - pointerY) * 0.025;
        cursorX += (cursorTargetX - cursorX) * 0.6;
        cursorY += (cursorTargetY - cursorY) * 0.6;
        cursorGlow.style.transform = `translate3d(${cursorX - 180}px, ${cursorY - 180}px, 0)`;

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
        resize();
        syncVisualLayers();
        applyMotionPreference();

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

        let resizeTimer;
        window.addEventListener('resize', () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 150);
        }, { passive: true });

        window.addEventListener('pointermove', (event) => {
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
        dripCanvas.remove();
        rays.remove();
        cursorGlow.remove();
    }

    initReveals();
})();
