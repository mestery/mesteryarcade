// Asteroids - Mestery Arcade
// Clean implementation: juicy neon arcade graphics, WebAudio sound,
// mobile touch controls and desktop keyboard.

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const livesElement = document.getElementById('lives');
const highScoreElement = document.getElementById('high-score');
const highScoreStartElement = document.getElementById('high-score-start');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const finalScoreElement = document.getElementById('final-score');
const bestScoreElement = document.getElementById('best-score');
const startButton = document.getElementById('start-button');
const restartButton = document.getElementById('restart-button');
const sfxToggle = document.getElementById('sfx-toggle');

const isTouchDevice = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

// DPR-aware canvas: keep the drawing logic in logical 800x600 units and
// scale the backing store to the displayed size for sharp graphics.
const LOGICAL_W = 800;
const LOGICAL_H = 600;

function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = canvas.getBoundingClientRect();
    // Use the element's current CSS size; fall back to logical size if zero
    const cssWidth = rect.width > 0 ? rect.width : LOGICAL_W;
    const cssHeight = rect.height > 0 ? rect.height : cssWidth * (LOGICAL_H / LOGICAL_W);
    const backingWidth = Math.round(cssWidth * dpr);
    const backingHeight = Math.round(cssHeight * dpr);
    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
        canvas.width = backingWidth;
        canvas.height = backingHeight;
    }
    ctx.setTransform(canvas.width / LOGICAL_W, 0, 0, canvas.height / LOGICAL_H, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

// Game state
let score = 0;
let lives = 3;
let highScore = parseInt(localStorage.getItem('asteroids_highscore') || '0', 10);
let gameRunning = true;
let showTitleScreen = true;
let gameOverShown = false;

// Input keys
const keys = {};
const touchControls = { left: false, right: false, thrust: false, fire: false };
let fireCooldown = 0;

// Entities
let asteroids = [];
let bullets = [];
let floatingTexts = [];
let particles = [];

// Background
let nebulas = [];
for (let i = 0; i < 6; i++) {
    nebulas.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        size: 150 + Math.random() * 200,
        hsl: [Math.floor(Math.random() * 360), 80, 15 + Math.random() * 20],
        opacity: 0.05 + Math.random() * 0.08,
        rotationSpeed: (Math.random() - 0.5) * 0.003,
        rotation: Math.random() * Math.PI,
        pulseSpeed: 0.5 + Math.random() * 1.5
    });
}

let stars = [];
for (let i = 0; i < 110; i++) {
    stars.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        size: Math.random() * 2.5,
        brightness: Math.random(),
        twinkleSpeed: 0.03 + Math.random() * 0.05,
        hue: Math.floor(Math.random() * 60 + 180),
        speed: Math.random() * 0.3
    });
}

// Shooting star streaks
let streaks = [];

// Ship
const ship = {
    x: LOGICAL_W / 2,
    y: LOGICAL_H / 2,
    angle: 0, // 0 = pointing up
    thrusting: false,
    rotationSpeed: 0.085,
    thrust: 0.5,
    velocity: { x: 0, y: 0 },
    radius: 15,
    blinkTimer: 0
};

function updateHighScoreDisplay() {
    if (highScoreElement) highScoreElement.textContent = highScore;
    if (highScoreStartElement) highScoreStartElement.textContent = highScore;
}

// Screen shake
let screenShake = { x: 0, y: 0, intensity: 0, duration: 0 };

function applyScreenShake() {
    if (screenShake.duration > 0) {
        screenShake.x = (Math.random() - 0.5) * screenShake.intensity;
        screenShake.y = (Math.random() - 0.5) * screenShake.intensity;
        screenShake.duration--;
        if (screenShake.duration === 0) {
            screenShake.x = 0;
            screenShake.y = 0;
        }
    } else {
        screenShake.x = 0;
        screenShake.y = 0;
    }
}

function triggerScreenShake(intensity, duration) {
    screenShake.intensity = intensity;
    screenShake.duration = duration;
}

// ============ Asteroids ============

function createAsteroidShape(radius) {
    const sides = 8 + Math.floor(Math.random() * 4);
    const vertices = [];
    for (let j = 0; j < sides; j++) {
        const angle = (j / sides) * Math.PI * 2;
        const variance = 0.7 + Math.random() * 0.4;
        vertices.push({ angle, distance: variance });
    }
    return vertices;
}

function makeAsteroid(x, y, radius) {
    const sides = 8 + Math.floor(Math.random() * 4);
    const vertices = createAsteroidShape(radius);
    const seed = Math.random();
    const baseHue = 20 + Math.random() * 30;
    const saturation = 70 + Math.random() * 20;
    const lightness = 35 + Math.random() * 35;
    let hue = baseHue;
    if (radius < 20) hue = 180 + Math.random() * 60;
    else if (radius < 35) hue = 20 + Math.random() * 40;

    return {
        x, y,
        radius,
        velocity: { x: (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 3 },
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 0.03,
        vertices,
        hue,
        saturation,
        lightness,
        seed
    };
}

function createAsteroids(count) {
    for (let i = 0; i < count; i++) {
        let asteroid = makeAsteroid(
            Math.random() * LOGICAL_W,
            Math.random() * LOGICAL_H,
            30 + Math.random() * 20
        );

        const distance = Math.hypot(asteroid.x - ship.x, asteroid.y - ship.y);
        if (distance < 120) {
            asteroid = makeAsteroid(
                Math.random() * LOGICAL_W,
                Math.random() * LOGICAL_H,
                30 + Math.random() * 20
            );
        }

        asteroids.push(asteroid);
    }
}

function updateAsteroids() {
    asteroids.forEach(asteroid => {
        asteroid.x += asteroid.velocity.x;
        asteroid.y += asteroid.velocity.y;
        asteroid.rotation += asteroid.rotationSpeed;

        if (asteroid.x < -asteroid.radius) asteroid.x = LOGICAL_W + asteroid.radius;
        if (asteroid.x > LOGICAL_W + asteroid.radius) asteroid.x = -asteroid.radius;
        if (asteroid.y < -asteroid.radius) asteroid.y = LOGICAL_H + asteroid.radius;
        if (asteroid.y > LOGICAL_H + asteroid.radius) asteroid.y = -asteroid.radius;
    });
}

function drawAsteroids() {
    asteroids.forEach(asteroid => {
        ctx.save();
        ctx.translate(asteroid.x, asteroid.y);
        ctx.rotate(asteroid.rotation);

        const { hue, saturation, lightness } = asteroid;
        const mainColor = `hsl(${hue}, ${saturation}%, ${lightness}%)`;

        const pulse = Math.sin(Date.now() / 400 + asteroid.seed * 10) * 5 + 10;
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 9 + pulse;
        ctx.shadowColor = mainColor;

        ctx.beginPath();
        asteroid.vertices.forEach((vertex, i) => {
            const x = Math.cos(vertex.angle) * asteroid.radius * vertex.distance;
            const y = Math.sin(vertex.angle) * asteroid.radius * vertex.distance;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.closePath();

        const gradient = ctx.createRadialGradient(
            -asteroid.radius * 0.35, -asteroid.radius * 0.35, asteroid.radius * 0.15,
            0, 0, asteroid.radius
        );
        gradient.addColorStop(0, `hsl(${hue}, ${saturation}%, ${lightness + 20}%)`);
        gradient.addColorStop(1, `hsl(${hue}, ${saturation}%, ${Math.max(5, lightness - 30)}%)`);

        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Craters
        const craterCount = Math.floor(asteroid.radius / 12);
        for (let i = 0; i < craterCount; i++) {
            const craterX = Math.cos(asteroid.seed * 20 + i * 2.5) * asteroid.radius * 0.45;
            const craterY = Math.sin(asteroid.seed * 20 + i * 2.5) * asteroid.radius * 0.45;
            const craterRadius = asteroid.radius * (0.1 + (i % 3) * 0.05);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.beginPath();
            ctx.arc(craterX, craterY, craterRadius, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });
}

// ============ Particles ============

function createExplosion(x, y, color) {
    const debrisCount = 12;
    for (let i = 0; i < debrisCount; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            life: 1.0,
            color: color || Math.floor(Math.random() * 60),
            size: 2 + Math.random() * 2,
            type: 'debris',
            decay: 0.96
        });
    }

    for (let i = 0; i < 8; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 12,
            vy: (Math.random() - 0.5) * 12,
            life: 1.0,
            color: 180 + Math.random() * 120,
            size: 1 + Math.random() * 2,
            type: 'spark'
        });
    }

    for (let i = 0; i < 10; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 1.0,
            color: 15 + Math.random() * 30,
            size: 2 + Math.random() * 3,
            type: 'fire'
        });
    }

    particles.push({
        x, y,
        radius: 5,
        maxRadius: Math.max(LOGICAL_W, LOGICAL_H) * 0.25,
        life: 1.0,
        color: 30,
        type: 'shockwave'
    });

    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const speed = 6 + Math.random() * 4;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            color: Math.floor(Math.random() * 60),
            size: 1 + Math.random() * 1.5,
            type: 'burst',
            decay: 0.94
        });
    }
}

function createThrusterParticle(x, y, angle) {
    const backAngle = angle + Math.PI; // behind the ship
    const spread = (Math.random() - 0.5) * 0.6;
    const speed = 3 + Math.random() * 3;
    particles.push({
        x, y,
        vx: Math.sin(backAngle + spread) * speed,
        vy: -Math.cos(backAngle + spread) * speed,
        life: 1.0,
        color: 15 + Math.random() * 25,
        size: 2 + Math.random() * 2.5,
        type: 'fire',
        decay: 0.9
    });
}

function drawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.x += particle.vx || 0;
        particle.y += particle.vy || 0;

        if (particle.decay) {
            particle.vx = (particle.vx || 0) * particle.decay;
            particle.vy = (particle.vy || 0) * particle.decay;
        }

        particle.life -= 0.025;
        if (particle.life <= 0) {
            particles.splice(i, 1);
            continue;
        }

        ctx.globalAlpha = particle.life;

        if (particle.type === 'shockwave') {
            particle.radius += 6 * particle.life;
            ctx.strokeStyle = `hsl(${particle.color}, 100%, ${50 + particle.life * 30}%)`;
            ctx.lineWidth = 2 * particle.life;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            ctx.stroke();
            continue;
        }

        if (particle.type === 'debris') {
            ctx.fillStyle = `hsl(${particle.color}, 80%, ${70 * particle.life}%)`;
            const size = particle.size * particle.life;
            ctx.shadowBlur = 5 * particle.life;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
            ctx.fill();
        } else if (particle.type === 'spark') {
            ctx.fillStyle = `hsl(${particle.color}, 100%, 75%)`;
            const size = particle.size * particle.life;
            ctx.shadowBlur = 5 * particle.life;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
            ctx.fill();
        } else if (particle.type === 'fire') {
            ctx.fillStyle = `hsl(${particle.color}, 90%, ${60 + particle.life * 30}%)`;
            const size = particle.size * (1.5 - particle.life);
            ctx.shadowBlur = 10 * particle.life;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, Math.max(0.5, size), 0, Math.PI * 2);
            ctx.fill();
        } else if (particle.type === 'burst') {
            ctx.fillStyle = `hsl(${particle.color}, 90%, ${70 + particle.life * 25}%)`;
            ctx.shadowBlur = 5 * particle.life;
            const size = particle.size * particle.life;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
}

// ============ Shooting stars ============

function maybeSpawnStreak() {
    if (Math.random() < 0.006 && streaks.length < 2) {
        const angle = (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 4 + Math.random() * Math.PI / 6);
        streaks.push({
            x: Math.random() * LOGICAL_W,
            y: Math.random() * LOGICAL_H * 0.5,
            vx: Math.cos(angle) * 6,
            vy: Math.sin(angle) * 6,
            life: 1.0
        });
    }
}

function updateStreaks() {
    maybeSpawnStreak();
    for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.03;
        if (s.life <= 0) streaks.splice(i, 1);
    }
}

function drawStreaks() {
    streaks.forEach(s => {
        const tailX = s.x - s.vx * 6;
        const tailY = s.y - s.vy * 6;
        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 255, 255, ${s.life})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
    });
}

// ============ Background ============

function drawBackground() {
    // Parallax starfield
    stars.forEach(star => {
        star.x += star.speed;
        star.y += star.speed * 0.5;

        if (star.x < 0) star.x = LOGICAL_W;
        if (star.x > LOGICAL_W) star.x = 0;
        if (star.y < 0) star.y = LOGICAL_H;
        if (star.y > LOGICAL_H) star.y = 0;
    });

    updateStreaks();

    // Nebulas
    nebulas.forEach(nebula => {
        nebula.rotation += nebula.rotationSpeed;
        const pulse = Math.sin(Date.now() / (2000 + nebula.pulseSpeed * 1000)) * 0.02 + nebula.opacity;

        ctx.save();
        ctx.translate(nebula.x, nebula.y);
        ctx.rotate(nebula.rotation);

        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, nebula.size);
        const [hue, sat, light] = nebula.hsl;

        gradient.addColorStop(0, `hsla(${hue}, ${sat}%, ${light}%, ${pulse * 1.5})`);
        gradient.addColorStop(0.5, `hsla(${hue}, ${sat}%, ${light}%, ${pulse})`);
        gradient.addColorStop(1, 'transparent');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, nebula.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });

    drawStreaks();

    // Stars
    stars.forEach(star => {
        star.brightness += star.twinkleSpeed;
        if (star.brightness > 1 || star.brightness < 0.2) {
            star.twinkleSpeed = -star.twinkleSpeed;
        }

        const alpha = 0.3 + star.brightness;
        const hue = star.hue;

        const twinkleSize = star.size * (0.5 + 0.5 * Math.sin(Date.now() / (100 + star.size * 20)));
        const glowRadius = star.size * 3;

        ctx.shadowBlur = 8;

        const glowGradient = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, glowRadius);
        glowGradient.addColorStop(0, `hsla(${hue}, 80%, 80%, ${alpha})`);
        glowGradient.addColorStop(1, 'transparent');

        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(star.x, star.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        const coreAlpha = alpha * (0.7 + 0.3 * Math.sin(Date.now() / (150 + star.size * 25)));
        ctx.fillStyle = `rgba(255, 255, 255, ${coreAlpha})`;
        ctx.shadowBlur = 0;

        const finalSize = twinkleSize * (0.5 + 0.3 * Math.sin(Date.now() / (180 + star.size * 20)));
        ctx.beginPath();
        ctx.arc(star.x, star.y, Math.max(0.4, finalSize), 0, Math.PI * 2);
        ctx.fill();

        if (star.size > 2.5) {
            ctx.strokeStyle = `hsla(${hue}, 80%, 75%, ${alpha})`;
            ctx.lineWidth = star.size * 0.6;
            const crossSize = star.size * 2;
            ctx.beginPath();
            ctx.moveTo(star.x - crossSize, star.y);
            ctx.lineTo(star.x + crossSize, star.y);
            ctx.moveTo(star.x, star.y - crossSize);
            ctx.lineTo(star.x, star.y + crossSize);
            ctx.stroke();
        }
    });
}

// ============ Floating texts ============

function drawFloatingTexts() {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const text = floatingTexts[i];
        text.y -= 1;
        text.life -= 0.02;

        if (text.life <= 0) {
            floatingTexts.splice(i, 1);
            continue;
        }

        ctx.save();
        ctx.globalAlpha = text.life;
        ctx.fillStyle = '#ffff00';
        ctx.font = `900 ${text.size}px 'Courier New', monospace`;
        ctx.shadowColor = '#ffaa00';
        ctx.shadowBlur = 5;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+' + text.text, text.x, text.y);
        ctx.restore();
    }
}

// ============ Ship ============

function updateShip() {
    // Rotation
    if (keys['ArrowLeft'] || touchControls.left) {
        ship.angle -= ship.rotationSpeed;
    }
    if (keys['ArrowRight'] || touchControls.right) {
        ship.angle += ship.rotationSpeed;
    }

    // Thrust
    if (keys['ArrowUp'] || touchControls.thrust) {
        ship.thrusting = true;
        ship.velocity.x += Math.sin(ship.angle) * ship.thrust;
        ship.velocity.y += -Math.cos(ship.angle) * ship.thrust;
    } else {
        ship.thrusting = false;
    }

    // Friction
    ship.velocity.x *= 0.98;
    ship.velocity.y *= 0.98;

    // Position
    ship.x += ship.velocity.x;
    ship.y += ship.velocity.y;

    // Wrap
    if (ship.x < -ship.radius) ship.x = LOGICAL_W + ship.radius;
    if (ship.x > LOGICAL_W + ship.radius) ship.x = -ship.radius;
    if (ship.y < -ship.radius) ship.y = LOGICAL_H + ship.radius;
    if (ship.y > LOGICAL_H + ship.radius) ship.y = -ship.radius;

    // Thruster particles
    if (ship.thrusting) {
        const exhaustX = ship.x - Math.sin(ship.angle) * ship.radius * 0.9;
        const exhaustY = ship.y + Math.cos(ship.angle) * ship.radius * 0.9;
        createThrusterParticle(exhaustX, exhaustY, ship.angle);
    }

    // Touch fire
    if (fireCooldown > 0) fireCooldown--;
    if (touchControls.fire && fireCooldown <= 0) {
        shootBullet();
        fireCooldown = 12;
    }

    // Auto-shoot with keyboard (space is event-driven, but holding space auto-fires too)
    if (keys[' '] && fireCooldown <= 0) {
        shootBullet();
        fireCooldown = 12;
    }
}

function drawShip() {
    if (ship.blinkTimer > 0) {
        ship.blinkTimer--;
        if (Math.floor(ship.blinkTimer / 5) % 2 === 0) {
            return;
        }
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    ctx.shadowBlur = ship.thrusting ? 22 : 15;
    ctx.shadowColor = '#00ffff';

    // Body
    ctx.strokeStyle = '#aaffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -ship.radius);
    ctx.lineTo(-ship.radius * 0.7, ship.radius);
    ctx.lineTo(0, ship.radius * 0.5);
    ctx.lineTo(ship.radius * 0.7, ship.radius);
    ctx.closePath();

    const bodyGradient = ctx.createLinearGradient(-ship.radius, -ship.radius, ship.radius, ship.radius);
    bodyGradient.addColorStop(0, '#002a5f');
    bodyGradient.addColorStop(0.5, '#001f3f');
    bodyGradient.addColorStop(1, '#002a5f');
    ctx.fillStyle = bodyGradient;
    ctx.fill();
    ctx.stroke();

    // Cockpit window
    const windowGradient = ctx.createRadialGradient(0, -ship.radius * 0.3, 1, 0, -ship.radius * 0.3, ship.radius * 0.25);
    windowGradient.addColorStop(0, '#ffffff');
    windowGradient.addColorStop(0.2, '#aaffff');
    windowGradient.addColorStop(0.5, '#44ffff');
    windowGradient.addColorStop(1, 'transparent');

    ctx.fillStyle = windowGradient;
    ctx.beginPath();
    ctx.arc(0, -ship.radius * 0.3, ship.radius * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Rim
    ctx.strokeStyle = '#aaffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -ship.radius * 0.3, ship.radius * 0.25, 0, Math.PI * 2);
    ctx.stroke();

    // Thrust flame
    if (ship.thrusting) {
        const flicker = Math.sin(Date.now() / 12) * 0.4 + 0.6;
        ctx.shadowBlur = 20 * flicker;
        ctx.shadowColor = '#ff3300';

        const flameLength = ship.radius * 1.5;
        const flameGradient = ctx.createLinearGradient(0, ship.radius, 0, ship.radius + flameLength);
        flameGradient.addColorStop(0, '#ff4400');
        flameGradient.addColorStop(0.5, '#ff8800');
        flameGradient.addColorStop(1, 'transparent');

        ctx.fillStyle = flameGradient;
        ctx.beginPath();
        ctx.moveTo(-ship.radius * 0.5, ship.radius);
        ctx.quadraticCurveTo(0, ship.radius + flameLength, ship.radius * 0.5, ship.radius);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    // Engine vents
    ctx.fillStyle = 'rgba(170, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(-ship.radius * 0.5, ship.radius * 0.3, 2, 0, Math.PI * 2);
    ctx.arc(ship.radius * 0.5, ship.radius * 0.3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

// ============ Bullets ============

function shootBullet() {
    const bulletX = ship.x + Math.sin(ship.angle) * ship.radius;
    const bulletY = ship.y - Math.cos(ship.angle) * ship.radius;

    const bulletSpeed = 7;
    SFX.ensure();
    SFX.play('shoot');
    bullets.push({
        x: bulletX,
        y: bulletY,
        velocity: {
            x: bulletSpeed * Math.sin(ship.angle) + ship.velocity.x,
            y: -bulletSpeed * Math.cos(ship.angle) + ship.velocity.y
        },
        radius: 2,
        color: '#0ff'
    });
}

function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        bullet.x += bullet.velocity.x;
        bullet.y += bullet.velocity.y;

        if (bullet.x < 0 || bullet.x > LOGICAL_W || bullet.y < 0 || bullet.y > LOGICAL_H) {
            bullets.splice(i, 1);
        }
    }
}

function drawBullets() {
    bullets.forEach(bullet => {
        ctx.shadowBlur = 10;
        ctx.shadowColor = bullet.color;
        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
        ctx.fill();

        if (Math.random() > 0.7) {
            ctx.shadowBlur = 5;
            ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.arc(bullet.x - bullet.velocity.x * 1.5, bullet.y - bullet.velocity.y * 1.5, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.shadowBlur = 0;
    });
}

// ============ Collisions ============

function checkCollisions() {
    // Bullet-Asteroid collisions
    const bulletsToRemove = [];
    const bulletsToProcess = [...bullets];

    for (let i = 0; i < bulletsToProcess.length; i++) {
        const bullet = bulletsToProcess[i];

        for (let j = asteroids.length - 1; j >= 0; j--) {
            const asteroid = asteroids[j];
            const dx = bullet.x - asteroid.x;
            const dy = bullet.y - asteroid.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < asteroid.radius) {
                const bulletIndex = bullets.indexOf(bullet);
                if (bulletIndex !== -1) bulletsToRemove.push(bulletIndex);

                createExplosion(asteroid.x, asteroid.y, null);

                const points = 100;
                floatingTexts.push({
                    x: asteroid.x,
                    y: asteroid.y,
                    text: points.toString(),
                    life: 1.0,
                    size: 24 + Math.random() * 10
                });

                triggerScreenShake(6, 12);
                SFX.play('explosion');

                if (asteroid.radius > 16) {
                    // Split into two smaller asteroids
                    for (let k = 0; k < 2; k++) {
                        const child = makeAsteroid(asteroid.x, asteroid.y, asteroid.radius / 2);
                        child.velocity = {
                            x: (Math.random() - 0.5) * 4.5,
                            y: (Math.random() - 0.5) * 4.5
                        };
                        asteroids.push(child);
                    }
                }

                asteroids.splice(j, 1);
                score += points;
                break;
            }
        }
    }

    for (let i = bulletsToRemove.length - 1; i >= 0; i--) {
        bullets.splice(bulletsToRemove[i], 1);
    }

    // Ship-Asteroid collisions
    for (let i = 0; i < asteroids.length; i++) {
        const asteroid = asteroids[i];
        const dx = ship.x - asteroid.x;
        const dy = ship.y - asteroid.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < ship.radius + asteroid.radius) {
            lives--;
            SFX.play('hit');
            triggerScreenShake(14, 18);
            createExplosion(ship.x, ship.y, 0);

            // Remove the asteroid that hit
            asteroids.splice(i, 1);

            if (lives <= 0) {
                gameOverShown = true;
                gameRunning = false;
                if (score > highScore) {
                    highScore = score;
                    localStorage.setItem('asteroids_highscore', String(highScore));
                    updateHighScoreDisplay();
                }
                showGameOver();
                break;
            } else {
                ship.x = LOGICAL_W / 2;
                ship.y = LOGICAL_H / 2;
                ship.velocity.x = 0;
                ship.velocity.y = 0;
                ship.blinkTimer = 90;
                triggerScreenShake(10, 10);
                break;
            }
        }
    }

    // Respawn asteroids if none left
    if (asteroids.length === 0 && gameRunning) {
        createAsteroids(5);
    }
}

// ============ Overlays ============

function showStartScreen() {
    if (startScreen) startScreen.classList.remove('hidden');
    if (gameOverScreen) gameOverScreen.classList.add('hidden');
}

function showGameOver() {
    if (gameOverScreen) gameOverScreen.classList.remove('hidden');
    if (finalScoreElement) finalScoreElement.textContent = score;
    if (bestScoreElement) bestScoreElement.textContent = highScore;
    SFX.stopMusic();
    SFX.play('gameover');
}

// ============ Sound toggle ============

function bindSoundToggle() {
    if (sfxToggle) {
        SFX.bindToggle('sfx-toggle');
    }
}

// ============ Touch controls ============

function setupTouchButton(btn, controlName) {
    if (!btn) return;

    let touchId = null;
    let isTouching = false;

    const handleStart = (e) => {
        if (!e.changedTouches || e.changedTouches.length === 0) {
            if (!isTouchDevice) {
                e.preventDefault();
                btn.classList.add('active');
            }
            return;
        }
        e.preventDefault();
        const touch = e.changedTouches[0];
        if (touchId === null) {
            touchId = touch.identifier;
            isTouching = true;
            touchControls[controlName] = true;
            btn.classList.add('active');
            if (controlName === 'fire') {
                SFX.ensure();
            }
        }
    };

    const handleMove = (e) => {
        if (!isTouching || !e.changedTouches || e.changedTouches.length === 0) return;
        const touch = Array.from(e.changedTouches).find(t => t.identifier === touchId);
        if (!touch) return;
        e.preventDefault();
        const rect = btn.getBoundingClientRect();
        const isOver = touch.clientX >= rect.left &&
                       touch.clientX <= rect.right &&
                       touch.clientY >= rect.top &&
                       touch.clientY <= rect.bottom;
        if (!isOver && isTouching) {
            touchControls[controlName] = false;
            btn.classList.remove('active');
        }
    };

    const handleEnd = (e) => {
        if (!e.changedTouches || e.changedTouches.length === 0) {
            if (!isTouchDevice) {
                e.preventDefault();
                touchControls[controlName] = false;
                btn.classList.remove('active');
            }
            return;
        }
        const touch = Array.from(e.changedTouches).find(t => t.identifier === touchId);
        if (!touch) return;
        e.preventDefault();
        touchControls[controlName] = false;
        btn.classList.remove('active');
        if (touchId === touch.identifier) {
            touchId = null;
            isTouching = false;
        }
    };

    btn.addEventListener('touchstart', handleStart, { passive: false });
    btn.addEventListener('touchmove', handleMove, { passive: false });
    btn.addEventListener('touchend', handleEnd);
    btn.addEventListener('touchcancel', handleEnd);

    btn.addEventListener('mousedown', (e) => {
        if (!isTouchDevice) {
            e.preventDefault();
            handleStart(e);
        }
    });

    btn.addEventListener('mouseup', (e) => {
        if (!isTouchDevice) {
            e.preventDefault();
            handleEnd(e);
        }
    });

    btn.addEventListener('mouseleave', (e) => {
        if (!isTouchDevice) {
            e.preventDefault();
            touchControls[controlName] = false;
            btn.classList.remove('active');
        }
    });
}

let touchDetected = false;

function showTouchControls() {
    if (!touchDetected && !isTouchDevice) return;
    const container = document.querySelector('.game-container');
    if (container) container.classList.add('has-controls');
}

function setupEventListeners() {
    window.addEventListener('keydown', (e) => {
        keys[e.key] = true;
        SFX.ensure();

        if (showTitleScreen && e.key === ' ') {
            e.preventDefault();
            startGame();
            return;
        }

        if (e.key === ' ' && gameRunning) {
            e.preventDefault();
            if (fireCooldown <= 0) {
                shootBullet();
                fireCooldown = 12;
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
    });

    // Show touch controls on first touch
    const enableTouch = () => {
        touchDetected = true;
        showTouchControls();
        SFX.ensure();
    };
    window.addEventListener('touchstart', enableTouch, { once: true, passive: true });
    window.addEventListener('touchmove', enableTouch, { once: true, passive: true });

    if (startButton) startButton.addEventListener('click', () => {
        SFX.ensure();
        SFX.play('start');
        startGame();
    });
    if (restartButton) restartButton.addEventListener('click', () => {
        SFX.ensure();
        SFX.play('start');
        restartGame();
    });

    bindSoundToggle();

    const touchButtons = [
        ['btn-rotate-left', 'left'],
        ['btn-rotate-right', 'right'],
        ['btn-thrust', 'thrust'],
        ['btn-fire', 'fire']
    ];
    touchButtons.forEach(([id, controlName]) => setupTouchButton(document.getElementById(id), controlName));

    // Prevent page scrolling on touch over the container
    const container = document.querySelector('.game-container');
    if (container) {
        container.addEventListener('touchmove', (e) => {
            if (gameRunning) e.preventDefault();
        }, { passive: false });
    }
}

// ============ Game flow ============

function startGame() {
    SFX.ensure();
    if (gameOverShown) {
        gameOverShown = false;
    }

    showTitleScreen = false;
    if (startScreen) startScreen.classList.add('hidden');
    if (gameOverScreen) gameOverScreen.classList.add('hidden');

    score = 0;
    lives = 3;
    gameRunning = true;

    ship.x = LOGICAL_W / 2;
    ship.y = LOGICAL_H / 2;
    ship.velocity.x = 0;
    ship.velocity.y = 0;
    ship.angle = 0;
    ship.blinkTimer = 0;
    fireCooldown = 0;

    asteroids = [];
    bullets = [];
    floatingTexts = [];
    streaks = [];
    createAsteroids(5);

    updateHighScoreDisplay();
    showTouchControls();

    SFX.stopMusic();
    SFX.music('asteroids');
}

function restartGame() {
    startGame();
}

// ============ Main loop ============

function gameLoop() {
    applyScreenShake();

    const bgGradient = ctx.createRadialGradient(
        LOGICAL_W / 2, LOGICAL_H / 2, 100,
        LOGICAL_W / 2, LOGICAL_H / 2, Math.max(LOGICAL_W, LOGICAL_H)
    );
    bgGradient.addColorStop(0, '#0a0a15');
    bgGradient.addColorStop(1, '#020208');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.save();
    ctx.translate(screenShake.x, screenShake.y);

    drawBackground();

    if (showTitleScreen || !gameRunning) {
        // Title or game over: only background and particles (explosion plays out)
        if (particles.length > 0) drawParticles();
        if (!showTitleScreen && !gameRunning) drawFloatingTexts();
        ctx.restore();
        requestAnimationFrame(gameLoop);
        return;
    }

    updateShip();
    drawShip();

    updateAsteroids();
    drawAsteroids();

    updateBullets();
    drawBullets();

    drawParticles();
    drawFloatingTexts();

    ctx.restore();

    checkCollisions();

    scoreElement.textContent = score;
    livesElement.textContent = lives;

    requestAnimationFrame(gameLoop);
}

// Init
function init() {
    resizeCanvas();
    createAsteroids(5);
    setupEventListeners();
    updateHighScoreDisplay();
    showStartScreen();
    gameLoop();
}

if (document.readyState === 'complete') {
    init();
} else {
    window.addEventListener('load', init);
}
