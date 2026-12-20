(() => {
    'use strict';

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rays = document.createElement('div');
    const canvas = document.createElement('canvas');
    const cursorGlow = document.createElement('div');

    rays.className = 'ambient-rays';
    rays.setAttribute('aria-hidden', 'true');
    rays.innerHTML = '<div class="ambient-ray"></div><div class="ambient-ray ambient-ray-secondary"></div>';

    canvas.id = 'ambient-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    cursorGlow.id = 'ambient-cursor-glow';
    cursorGlow.setAttribute('aria-hidden', 'true');

    document.body.insertBefore(rays, document.body.firstChild);
    document.body.insertBefore(canvas, rays.nextSibling);
    document.body.insertBefore(cursorGlow, canvas.nextSibling);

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

    function createFeather(randomY = true) {
        const depth = 0.35 + Math.random() * 0.65;

        return {
            baseX: Math.random() * width,
            y: randomY ? Math.random() * height : -30,
            size: 9 + Math.random() * 13 * depth,
            speed: 7 + Math.random() * 9 * depth,
            wind: -2 + Math.random() * 5,
            sway: 8 + Math.random() * 15,
            phase: Math.random() * Math.PI * 2,
            phaseSpeed: 0.35 + Math.random() * 0.45,
            angle: Math.random() * Math.PI * 2,
            rotationSpeed: -0.12 + Math.random() * 0.24,
            alpha: 0.1 + Math.random() * 0.12,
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

        const count = width < 640 ? 5 : width < 1200 ? 8 : 11;
        feathers = Array.from({ length: count }, () => createFeather());
        draw();
    }

    function drawFeather(feather) {
        const x = feather.baseX + Math.sin(feather.phase) * feather.sway + pointerX * 18 * feather.depth;
        const y = feather.y + pointerY * 12 * feather.depth;
        const scale = feather.size / 24;
        const color = feather.amber ? '202, 138, 4' : '229, 229, 229';

        context.save();
        context.translate(x, y);
        context.rotate(feather.angle + Math.sin(feather.phase) * 0.2);
        context.scale(scale, scale);

        context.beginPath();
        context.moveTo(0, -14);
        context.bezierCurveTo(8, -10, 11, -1, 6, 7);
        context.bezierCurveTo(4, 11, 1, 13, 0, 15);
        context.bezierCurveTo(-2, 10, -9, 7, -8, 0);
        context.bezierCurveTo(-7, -8, -3, -12, 0, -14);
        context.closePath();
        context.fillStyle = `rgba(${color}, ${feather.alpha})`;
        context.fill();

        context.beginPath();
        context.moveTo(0, -12);
        context.quadraticCurveTo(2, 1, 0, 18);
        context.strokeStyle = `rgba(${color}, ${feather.alpha * 1.45})`;
        context.lineWidth = 0.65;
        context.stroke();

        context.lineWidth = 0.45;
        for (let barbY = -7; barbY <= 7; barbY += 3.5) {
            const spread = 5 - Math.abs(barbY) * 0.25;
            context.beginPath();
            context.moveTo(0, barbY + 3);
            context.lineTo(spread, barbY);
            context.moveTo(0, barbY + 3);
            context.lineTo(-spread, barbY);
            context.stroke();
        }

        context.restore();
    }

    function draw() {
        if (!context) {
            return;
        }

        context.clearRect(0, 0, width, height);
        feathers.forEach(drawFeather);
    }

    function update(delta) {
        pointerX += (pointerTargetX - pointerX) * 0.025;
        pointerY += (pointerTargetY - pointerY) * 0.025;
        cursorX += (cursorTargetX - cursorX) * 0.18;
        cursorY += (cursorTargetY - cursorY) * 0.18;
        cursorGlow.style.transform = `translate3d(${cursorX - 180}px, ${cursorY - 180}px, 0)`;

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
            draw();
        } else {
            start();
        }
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
        applyMotionPreference();

        let resizeTimer;
        window.addEventListener('resize', () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 150);
        }, { passive: true });

        window.addEventListener('pointermove', (event) => {
            pointerTargetX = (event.clientX / width - 0.5) * 2;
            pointerTargetY = (event.clientY / height - 0.5) * 2;
            cursorTargetX = event.clientX;
            cursorTargetY = event.clientY;
        }, { passive: true });

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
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
        rays.remove();
        cursorGlow.remove();
    }

    initReveals();
})();
