// Donkey Kong Game - Mestery Arcade
const LOGICAL_W = 800;
const LOGICAL_H = 600;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Elements
const scoreElement = document.getElementById('score');
const livesElement = document.getElementById('lives');
const highScoreElement = document.getElementById('high-score');
const overlayElement = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const overlayText = document.getElementById('overlay-text');
const overlayHigh = document.getElementById('overlay-high');
const overlayBtn = document.getElementById('overlay-btn');
const container = document.getElementById('game-container');

// Game variables
let score = 0;
let lives = 3;
let gameRunning = true;
let highScore = parseInt(localStorage.getItem('donkeykong_highscore')) || 0;
highScoreElement.textContent = 'High: ' + highScore;

// Ghost: invuln window after a hit
let invulnUntil = 0;

// Player object (Retro Arcade Style)
const player = {
    x: 50,
    y: 400,
    width: 28,
    height: 36,
    speed: 4,
    jumpForce: 18,
    velocityY: 0,
    isJumping: false,
    direction: 'right',
    color: '#ff1a1a'
};

// Platforms
const platforms = [
    { x: 0, y: 560, width: 800, height: 40, color: '#c0392b', topColor: '#e74c3c' }, // Ground
    { x: 80, y: 490, width: 250, height: 18, color: '#c0392b', topColor: '#e74c3c' },
    { x: 450, y: 420, width: 270, height: 18, color: '#c0392b', topColor: '#e74c3c' },
    { x: 50, y: 350, width: 240, height: 18, color: '#c0392b', topColor: '#e74c3c' },
    { x: 480, y: 280, width: 270, height: 18, color: '#c0392b', topColor: '#e74c3c' }
];

// Donkey Kong (enemy)
const donkeyKong = {
    x: 680,
    y: 110,
    width: 56,
    height: 48,
    color: '#8b4513',
    skinColor: '#deb887',
    animateFrame: 0,
    armDirection: 1
};

// Barrels
let barrels = [];

function updateGameInfo() {
    scoreElement.textContent = 'Score: ' + score;
    livesElement.textContent = 'Lives: ' + lives;
}

// ---- drawing ----

function drawPlayer() {
    const { x, y, width, height } = player;

    // Invulnerability blink
    if (Date.now() < invulnUntil && Math.floor(Date.now() / 90) % 2 === 0) {
        return; // skip draw to blink
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + 3, y + height - 2, width - 6, 2);

    // Body
    ctx.fillStyle = player.color;
    ctx.fillRect(x, y + 10, width, height - 10);

    // Head
    ctx.fillStyle = '#ffcc80';
    ctx.fillRect(x + 4, y, width - 8, 10);

    // Overalls
    ctx.fillStyle = '#2980b9';
    ctx.fillRect(x + 4, y + 16, width - 8, height - 20);

    // Arms
    ctx.fillStyle = '#ffcc80';
    ctx.fillRect(x - 2, y + 14, 6, 8);
    ctx.fillRect(x + width - 2, y + 14, 6, 8);

    // Face details
    ctx.fillStyle = '#000';
    if (player.direction === 'right') {
        ctx.fillRect(x + width - 10, y + 3, 2, 4);
        ctx.fillRect(x + width - 6, y + 3, 2, 4);
    } else {
        ctx.fillRect(x + 6, y + 3, 2, 4);
        ctx.fillRect(x + 10, y + 3, 2, 4);
    }

    // Hat
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x + 2, y - 2, width - 4, 3);
}

function drawPlatforms() {
    platforms.forEach(platform => {
        // Main body
        ctx.fillStyle = platform.color;
        ctx.fillRect(platform.x, platform.y, platform.width, platform.height);

        // Top highlight
        ctx.fillStyle = platform.topColor;
        ctx.fillRect(platform.x, platform.y, platform.width, 6);

        // Border
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 2;
        ctx.strokeRect(platform.x, platform.y, platform.width, platform.height);

        // Decorative rungs
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        for (let i = 10; i < platform.width; i += 30) {
            ctx.fillRect(platform.x + i, platform.y + 8, 2, platform.height - 16);
        }
    });
}

function drawDonkeyKong() {
    const { x, y, width, height } = donkeyKong;

    if (Math.floor(Date.now() / 200) % 2 === 0) {
        donkeyKong.armDirection = -donkeyKong.armDirection;
    }

    // Body (brown fur)
    ctx.fillStyle = donkeyKong.color;
    ctx.fillRect(x + 10, y + 20, width - 20, height - 20);

    // Belly
    ctx.fillStyle = '#a1887f';
    ctx.fillRect(x + 20, y + 25, width - 40, height - 30);

    // Head
    ctx.fillStyle = donkeyKong.color;
    ctx.fillRect(x + 12, y, width - 24, 20);

    // Face
    ctx.fillStyle = donkeyKong.skinColor;
    ctx.fillRect(x + 16, y + 4, width - 32, 12);

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 20, y + 6, 5, 5);
    ctx.fillRect(x + width - 25, y + 6, 5, 5);

    ctx.fillStyle = '#000';
    ctx.fillRect(x + 21, y + 7, 2, 3);
    ctx.fillRect(x + width - 24, y + 7, 2, 3);

    // Eyebrows
    ctx.fillStyle = '#4e342e';
    if (donkeyKong.animateFrame % 10 < 5) {
        ctx.fillRect(x + 22, y - 2, 8, 3);
    } else {
        ctx.fillRect(x + width - 30, y - 2, 8, 3);
    }

    // Arms swinging
    ctx.fillStyle = donkeyKong.color;
    const armOffset = 4 * Math.sin(Date.now() / 150);

    ctx.save();
    ctx.translate(x + 12, y + 25);
    ctx.rotate(-Math.PI / 4 + armOffset * 0.1);
    ctx.fillRect(0, 0, 6, 20);
    ctx.restore();

    ctx.save();
    ctx.translate(x + width - 12, y + 25);
    ctx.rotate(Math.PI / 4 + armOffset * 0.1);
    ctx.fillRect(0, 0, 6, 20);
    ctx.restore();

    // Fingers
    ctx.fillStyle = donkeyKong.skinColor;
    if (donkeyKong.armDirection > 0) {
        ctx.fillRect(x + width - 14, y + 23, 2, 6);
        ctx.fillRect(x + width - 8, y + 25, 2, 6);
    } else {
        ctx.fillRect(x + 10, y + 23, 2, 6);
        ctx.fillRect(x + 16, y + 25, 2, 6);
    }

    // Legs
    ctx.fillStyle = donkeyKong.color;
    ctx.fillRect(x + 18, y + height - 12, 6, 12);
    ctx.fillRect(x + width - 24, y + height - 12, 6, 12);

    // Feet
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(x + 16, y + height, 10, 4);
    ctx.fillRect(x + width - 26, y + height, 10, 4);
}

function drawBarrels() {
    barrels.forEach(barrel => {
        const rotation = (Date.now() / 50) * barrel.direction;

        ctx.save();
        ctx.translate(barrel.x, barrel.y);
        ctx.rotate(rotation);

        const grad = ctx.createLinearGradient(-barrel.radius, -barrel.radius, barrel.radius, barrel.radius);
        grad.addColorStop(0, '#8d6e63');
        grad.addColorStop(0.5, '#a1887f');
        grad.addColorStop(1, '#6d4c41');
        ctx.fillStyle = grad;
        ctx.fillRect(-barrel.radius, -barrel.radius / 2, barrel.radius * 2, barrel.radius);

        // Hoops
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(-barrel.radius, -barrel.radius / 2 + 2, 4, barrel.radius - 4);
        ctx.fillRect(barrel.radius - 4, -barrel.radius / 2 + 2, 4, barrel.radius - 4);
        ctx.fillRect(-2, -barrel.radius / 2 + 4, 4, barrel.radius - 8);

        ctx.restore();
    });
}

function drawBackground() {
    // Gradient backdrop
    const bgGradient = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    bgGradient.addColorStop(0, '#1a237e');
    bgGradient.addColorStop(0.5, '#4a148c');
    bgGradient.addColorStop(1, '#3e2723');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Decorative clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(100, 80, 25, 0, Math.PI * 2);
    ctx.arc(130, 85, 20, 0, Math.PI * 2);
    ctx.arc(160, 75, 25, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(600, 120, 30, 0, Math.PI * 2);
    ctx.arc(640, 115, 25, 0, Math.PI * 2);
    ctx.arc(670, 125, 30, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow strip
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, LOGICAL_H - 8, LOGICAL_W, 8);
}

// ---- gameplay ----

function updateBarrels() {
    for (let i = barrels.length - 1; i >= 0; i--) {
        const barrel = barrels[i];
        barrel.y += 3;
        barrel.x += barrel.direction * 2;

        if (barrel.y > LOGICAL_H + 40) {
            barrels.splice(i, 1);
        }
    }
}

function spawnBarrel() {
    if (Math.random() < 0.012) {
        barrels.push({
            x: donkeyKong.x + 25,
            y: donkeyKong.y + 50,
            radius: 15,
            direction: Math.random() > 0.5 ? 1 : -1
        });
    }
}

function checkCollisions() {
    if (Date.now() < invulnUntil) return;

    // Player vs barrel
    for (let i = barrels.length - 1; i >= 0; i--) {
        const barrel = barrels[i];
        const dx = (player.x + player.width / 2) - barrel.x;
        const dy = (player.y + player.height / 2) - barrel.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < player.width / 2 + barrel.radius) {
            lives--;
            updateGameInfo();
            barrels.splice(i, 1);
            invulnUntil = Date.now() + 1500;
            SFX.play('hit');

            if (lives <= 0) {
                endGame(false);
            }
            return; // one hit per frame
        }
    }

    // Player vs Donkey Kong — must land on top to win
    if (player.x < donkeyKong.x + donkeyKong.width &&
        player.x + player.width > donkeyKong.x &&
        player.y < donkeyKong.y + donkeyKong.height &&
        player.y + player.height > donkeyKong.y) {

        const hitFromTop = player.y + player.height - donkeyKong.y <= 10 &&
                           player.velocityY > 0;

        if (hitFromTop) {
            score += 100;
            updateGameInfo();
            endGame(true);
        } else {
            lives--;
            updateGameInfo();
            invulnUntil = Date.now() + 1500;
            SFX.play('hit');
            if (lives <= 0) {
                endGame(false);
            }
        }
    }
}

function updatePlayer() {
    if (keys['ArrowLeft'] || touchControls.left) {
        player.x -= player.speed;
        player.direction = 'left';
    } else if (keys['ArrowRight'] || touchControls.right) {
        player.x += player.speed;
        player.direction = 'right';
    }

    if (player.isJumping) {
        player.velocityY += 0.8;
    }

    player.y += player.velocityY;

    // Platform collision
    let onPlatform = false;
    platforms.forEach(platform => {
        if (player.x + player.width > platform.x &&
            player.x < platform.x + platform.width &&
            player.y + player.height <= platform.y + 10 &&
            player.y + player.height + player.velocityY >= platform.y) {
            player.y = platform.y - player.height;
            player.velocityY = 0;
            player.isJumping = false;
            onPlatform = true;
        }
    });

    // Edge detection — fall off platform when no longer over it
    if (!onPlatform && !player.isJumping) {
        let isOnPlatform = false;
        platforms.forEach(platform => {
            if (player.x + player.width > platform.x &&
                player.x < platform.x + platform.width &&
                player.y + player.height >= platform.y &&
                player.y + player.height <= platform.y + 10) {
                isOnPlatform = true;
            }
        });
        if (!isOnPlatform) {
            player.isJumping = true;
        }
    }

    // Ground collision
    if (!onPlatform && player.y > LOGICAL_H - player.height) {
        player.y = LOGICAL_H - player.height;
        player.velocityY = 0;
        player.isJumping = false;
    }

    // Bounds
    if (player.x < 0) player.x = 0;
    if (player.x > LOGICAL_W - player.width) player.x = LOGICAL_W - player.width;
}

function doJump() {
    if (!gameRunning) return;

    if (!player.isJumping) {
        player.velocityY = -player.jumpForce;
        player.isJumping = true;
        SFX.play('jump');
    } else if (player.velocityY < 0) {
        // Double jump
        player.velocityY = -player.jumpForce * 0.8;
        SFX.play('jump');
    }
}

function endGame(won) {
    if (!gameRunning && !won) return;
    gameRunning = false;

    SFX.music(null);

    const isNewHigh = score > highScore;
    if (isNewHigh) {
        highScore = score;
        try { localStorage.setItem('donkeykong_highscore', String(highScore)); } catch (e) {}
        highScoreElement.textContent = 'High: ' + highScore;
    }

    overlayTitle.textContent = won ? 'YOU WIN!' : 'GAME OVER';
    overlayTitle.style.color = won ? '#ffd700' : '#ff5555';
    overlayMsg.textContent = won ? 'You defeated Donkey Kong!' : '';
    overlayText.textContent = 'Score: ' + score;
    overlayHigh.classList.toggle('hidden', !isNewHigh);
    overlayBtn.textContent = 'PLAY AGAIN';
    overlayElement.classList.remove('hidden');

    SFX.play(won ? 'win' : 'gameover');
}

function resetGame() {
    score = 0;
    lives = 3;
    gameRunning = true;
    invulnUntil = 0;

    player.x = 50;
    player.y = LOGICAL_H - player.height;
    player.velocityY = 0;
    player.isJumping = false;
    player.direction = 'right';

    barrels = [];
    updateGameInfo();

    overlayElement.classList.add('hidden');
    keys = {};

    SFX.music('donkeykong');
}

// ---- input ----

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
            btn.classList.add('active');

            if (controlName === 'jump') {
                doJump();
            } else {
                touchControls[controlName] = true;
            }
        }
        SFX.music('donkeykong');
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

        if (controlName !== 'jump') {
            touchControls[controlName] = false;
        }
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
            if (controlName !== 'jump') touchControls[controlName] = false;
            btn.classList.remove('active');
        }
    });
}

let touchControls = {
    left: false,
    right: false,
    jump: false
};

let isTouchDevice = false;

setupTouchButton(document.getElementById('btn-left'), 'left');
setupTouchButton(document.getElementById('btn-right'), 'right');
setupTouchButton(document.getElementById('btn-jump'), 'jump');

// Touch detection
document.addEventListener('touchstart', () => {
    if (!isTouchDevice) {
        isTouchDevice = true;
        container.classList.add('has-controls');
        SFX.music('donkeykong');
    }
}, { passive: true, once: true });

document.addEventListener('touchmove', () => {
    if (!isTouchDevice) {
        isTouchDevice = true;
        container.classList.add('has-controls');
    }
}, { passive: true, once: true });

if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    isTouchDevice = true;
    container.classList.add('has-controls');
}

// Keyboard controls
let keys = {};

document.addEventListener('keydown', (e) => {
    if (!gameRunning) return;

    if ((e.key === 'ArrowUp' || e.key === ' ') && e.repeat) return;

    keys[e.key] = true;

    if (e.key === 'ArrowUp' || e.key === ' ') {
        e.preventDefault();
        doJump();
        SFX.music('donkeykong');
    }
    if (e.key.startsWith('Arrow')) {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Overlay restart button
overlayBtn.addEventListener('click', resetGame);
restartButton: {
    // hook for keyboard restart
}

// Restart via Enter/Space on game over screen
document.addEventListener('keydown', (e) => {
    if (!gameRunning && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        resetGame();
    }
});

// Main loop
function gameLoop() {
    drawBackground();

    if (gameRunning) {
        updatePlayer();
        updateBarrels();
        spawnBarrel();
        checkCollisions();

        if (gameRunning) {
            score += 1;
            updateGameInfo();
        }
    }

    drawPlatforms();
    drawDonkeyKong();
    drawBarrels();
    drawPlayer();

    requestAnimationFrame(gameLoop);
}

function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    updateGameInfo();
    SFX.bindToggle('sfx-toggle');
    gameLoop();
}

init();
