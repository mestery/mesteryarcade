// Mrs. PacMan Game Implementation with Maze and Collision Detection
const LOGICAL_W = 600;
const LOGICAL_H = 570;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const livesElement = document.getElementById('lives');
const highScoreElement = document.getElementById('highScore');
const gameOverElement = document.getElementById('gameOver');
const finalScoreElement = document.getElementById('finalScore');
const newHighElement = document.getElementById('newHigh');
const restartButton = document.getElementById('btn-restart');

function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderMazeCache();
}

// Game variables
let score = 0;
let lives = 3;
let gameRunning = true;
let highScore = parseInt(localStorage.getItem('mrspacman_highscore')) || 0;
highScoreElement.textContent = highScore;

// Power-up orb properties
const POWER_ORB_RADIUS = 8;
const POWER_UP_DURATION = 5000; // 5 seconds in milliseconds
let powerOrbs = [];
let powerModeActive = false;
let powerModeEndTime = 0;

// Define maze layout (1 = wall, 0 = path)
const mazeLayout = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
    [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

// Maze dimensions
const cellSize = 30;
const rows = mazeLayout.length;
const cols = mazeLayout[0].length;

// Mrs. PacMan properties
const pacman = {
    x: 50,
    y: 50,
    radius: 12,
    speed: 3,
    direction: 'right',
    mouthPhase: 0
};

// Ghosts array
const ghosts = [
    { x: 200, y: 150, radius: 12, speed: 2, color: '#FF0000', direction: 'left', eaten: false },
    { x: 350, y: 200, radius: 12, speed: 2, color: '#00FFFF', direction: 'up', eaten: false },
    { x: 150, y: 300, radius: 12, speed: 2, color: '#FF00FF', direction: 'down', eaten: false },
    { x: 450, y: 300, radius: 12, speed: 2, color: '#FFFF00', direction: 'right', eaten: false }
];

function isGhostVulnerable(ghost) {
    return powerModeActive && !ghost.eaten;
}

function isGhostEaten(ghost) {
    return ghost.eaten;
}

// Food array
const food = [];

// Last-eat sound throttle
let lastEatSound = 0;

// Power orbs
function createPowerOrbs() {
    powerOrbs = [];

    const orbPositions = [
        { col: 1, row: 1 },
        { col: 18, row: 1 },
        { col: 1, row: 14 },
        { col: 18, row: 14 }
    ];

    orbPositions.forEach(pos => {
        powerOrbs.push({
            x: pos.col * cellSize + cellSize / 2,
            y: pos.row * cellSize + cellSize / 2,
            radius: POWER_ORB_RADIUS,
            pulsePhase: Math.random() * Math.PI * 2
        });
    });
}

// Create food dots based on maze paths
function createFood() {
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            if (mazeLayout[row][col] === 0) {
                const x = col * cellSize + cellSize / 2;
                const y = row * cellSize + cellSize / 2;

                const pacmanStartX = 50;
                const pacmanStartY = 50;

                let hasPowerOrb = false;
                for (let i = 0; i < powerOrbs.length; i++) {
                    const orb = powerOrbs[i];
                    if (Math.abs(x - orb.x) < 5 && Math.abs(y - orb.y) < 5) {
                        hasPowerOrb = true;
                        break;
                    }
                }

                if (Math.abs(x - pacmanStartX) > 20 || Math.abs(y - pacmanStartY) > 20) {
                    if (!hasPowerOrb) {
                        food.push({ x, y, radius: 4 });
                    }
                }
            }
        }
    }
}

// Maze cache (pre-rendered once per resize)
let mazeCache = null;

function renderMazeCache() {
    mazeCache = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    mazeCache.width = LOGICAL_W * dpr;
    mazeCache.height = LOGICAL_H * dpr;
    const mctx = mazeCache.getContext('2d');
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            if (mazeLayout[row][col] === 1) {
                const x = col * cellSize;
                const y = row * cellSize;

                // Wall base with subtle vertical gradient
                const grad = mctx.createLinearGradient(x, y, x, y + cellSize);
                grad.addColorStop(0, '#1e40af');
                grad.addColorStop(1, '#0b2a6b');
                mctx.fillStyle = grad;
                mctx.fillRect(x, y, cellSize, cellSize);

                // Glow accent line at the top edge
                mctx.fillStyle = 'rgba(96, 165, 250, 0.5)';
                mctx.fillRect(x, y, cellSize, 2);

                // Border
                mctx.strokeStyle = '#3b82f6';
                mctx.lineWidth = 1.5;
                mctx.strokeRect(x + 0.75, y + 0.75, cellSize - 1.5, cellSize - 1.5);
            }
        }
    }
}

function drawMaze() {
    if (mazeCache) ctx.drawImage(mazeCache, 0, 0, LOGICAL_W, LOGICAL_H);
}

// Draw Mrs. PacMan
function drawPacman() {
    pacman.mouthPhase += 0.2;

    let startAngle, endAngle;
    const mouthAnim = 0.1 + 0.1 * Math.abs(Math.sin(pacman.mouthPhase));
    switch (pacman.direction) {
        case 'right':
            startAngle = 0.2 * Math.PI + mouthAnim; endAngle = 1.8 * Math.PI - mouthAnim; break;
        case 'left':
            startAngle = 1.2 * Math.PI + mouthAnim; endAngle = 0.8 * Math.PI - mouthAnim; break;
        case 'up':
            startAngle = 1.7 * Math.PI + mouthAnim; endAngle = 1.3 * Math.PI - mouthAnim; break;
        case 'down':
            startAngle = 0.7 * Math.PI + mouthAnim; endAngle = 0.3 * Math.PI - mouthAnim; break;
    }

    // Glow
    ctx.save();
    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 18;

    // Body wedge
    ctx.beginPath();
    ctx.moveTo(pacman.x, pacman.y);
    ctx.arc(pacman.x, pacman.y, pacman.radius, startAngle, endAngle);
    ctx.closePath();
    const bodyGrad = ctx.createRadialGradient(pacman.x, pacman.y, 0, pacman.x, pacman.y, pacman.radius);
    bodyGrad.addColorStop(0, '#FFF176');
    bodyGrad.addColorStop(1, '#FFD700');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // Bow (distinctive pink bow)
    ctx.fillStyle = '#FF69B4';
    const bowSize = pacman.radius * 0.6;

    ctx.beginPath();
    ctx.arc(pacman.x, pacman.y - pacman.radius * 0.7, bowSize * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(pacman.x - bowSize * 0.5, pacman.y - pacman.radius * 0.4, bowSize * 0.4, bowSize * 0.6, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(pacman.x + bowSize * 0.5, pacman.y - pacman.radius * 0.4, bowSize * 0.4, bowSize * 0.6, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    const eyeOffsetX = pacman.radius * 0.5;
    const eyeOffsetY = -pacman.radius * 0.3;
    const eyeSize = pacman.radius * 0.25;

    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(pacman.x - eyeOffsetX * 0.5, pacman.y + eyeOffsetY, eyeSize * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pacman.x + eyeOffsetX * 0.5, pacman.y + eyeOffsetY, eyeSize * 0.7, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#000';
    const pupilOffset = Math.sin(pacman.mouthPhase) * 1.5;
    ctx.beginPath(); ctx.arc(pacman.x - eyeOffsetX * 0.5 + pupilOffset, pacman.y + eyeOffsetY, eyeSize * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(pacman.x + eyeOffsetX * 0.5 + pupilOffset, pacman.y + eyeOffsetY, eyeSize * 0.3, 0, Math.PI * 2); ctx.fill();
}

// Draw ghosts (scalloped-bottom shape)
function drawGhosts() {
    const now = Date.now();
    ghosts.forEach(ghost => {
        if (isGhostEaten(ghost)) {
            // Invisible body, just eyes drifting home
            ctx.save();
            ctx.shadowColor = '#FFF';
            ctx.shadowBlur = 6;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(ghost.x - 4, ghost.y - 2, 3, 0, Math.PI * 2);
            ctx.arc(ghost.x + 4, ghost.y - 2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(ghost.x - 4, ghost.y - 2, 1.5, 0, Math.PI * 2);
            ctx.arc(ghost.x + 4, ghost.y - 2, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }

        let drawColor;
        if (isGhostVulnerable(ghost)) {
            drawColor = (Math.floor(now / 100) % 2 === 0) ? '#0000FF' : '#8A2BE2';
        } else {
            drawColor = ghost.color;
        }

        ctx.save();
        ctx.shadowColor = drawColor;
        ctx.shadowBlur = isGhostVulnerable(ghost) ? 16 : 10;

        // Body: arc on top + scalloped skirt at bottom
        ctx.beginPath();
        ctx.moveTo(ghost.x - ghost.radius, ghost.y);
        ctx.arc(ghost.x, ghost.y, ghost.radius, Math.PI, 0, false);
        // Bottom skirt: 3 humps
        const skirtY = ghost.y + ghost.radius * 0.7;
        const humpRadius = ghost.radius / 3;
        for (let i = 0; i < 3; i++) {
            const x = ghost.x + ghost.radius - humpRadius - i * humpRadius * 2;
            ctx.arc(x, skirtY, humpRadius, 0, Math.PI, false);
        }
        ctx.closePath();
        ctx.fillStyle = drawColor;
        ctx.fill();
        ctx.restore();

        // Eyes
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ghost.x - 4, ghost.y - 2, 3.5, 0, Math.PI * 2);
        ctx.arc(ghost.x + 4, ghost.y - 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(ghost.x - 4, ghost.y - 2, 1.5, 0, Math.PI * 2);
        ctx.arc(ghost.x + 4, ghost.y - 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Draw food
function drawFood() {
    const now = Date.now();
    food.forEach(dot => {
        const pulse = Math.sin(now * 0.005 + dot.x * 0.1) * 0.5 + 0.5; // gentle twinkle
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 215, 0, ${0.7 + pulse * 0.3})`;
        ctx.fill();
    });
}

// Draw power-up orbs
let frameCount = 0;
function drawPowerOrbs() {
    frameCount++;

    powerOrbs.forEach(orb => {
        const pulse = Math.sin(frameCount * 0.1 + orb.pulsePhase) * 2;
        const currentRadius = orb.radius + pulse;

        // Outer glow
        const glowGradient = ctx.createRadialGradient(orb.x, orb.y, currentRadius, orb.x, orb.y, currentRadius + 10);
        glowGradient.addColorStop(0, 'rgba(137, 204, 255, 0.65)');
        glowGradient.addColorStop(1, 'rgba(137, 204, 255, 0)');
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, currentRadius + 10, 0, Math.PI * 2);
        ctx.fillStyle = glowGradient;
        ctx.fill();

        // Inner circle
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, currentRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#89CCFF';
        ctx.fill();

        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

// Check if position is valid (not a wall)
function isValidPosition(x, y) {
    const col = Math.floor(x / cellSize);
    const row = Math.floor(y / cellSize);

    if (col < 0 || col >= cols) {
        return true; // Horizontal wrapping allowed
    }

    const wrappedRow = (row + rows) % rows;

    if (wrappedRow < 0 || wrappedRow >= rows) {
        return true;
    }

    return mazeLayout[wrappedRow][col] === 0;
}

// Move PacMan with collision detection
function movePacman() {
    const oldX = pacman.x;
    const oldY = pacman.y;

    switch (pacman.direction) {
        case 'up': pacman.y -= pacman.speed; break;
        case 'down': pacman.y += pacman.speed; break;
        case 'left': pacman.x -= pacman.speed; break;
        case 'right': pacman.x += pacman.speed; break;
    }

    // Wrap horizontally
    if (pacman.x < -cellSize) pacman.x = LOGICAL_W + cellSize;
    else if (pacman.x > LOGICAL_W + cellSize) pacman.x = -cellSize;

    // Vertical: just clamp to stay inside
    if (pacman.y < -cellSize) pacman.y = LOGICAL_H + cellSize;
    else if (pacman.y > LOGICAL_H + cellSize) pacman.y = -cellSize;

    if (!isValidPosition(pacman.x, pacman.y)) {
        pacman.x = oldX;
        pacman.y = oldY;
    }
}

// Move ghosts with collision detection
function moveGhosts() {
    ghosts.forEach(ghost => {
        let currentSpeed = ghost.speed;

        if (isGhostEaten(ghost)) {
            currentSpeed = ghost.speed * 1.5;
        } else if (isGhostVulnerable(ghost)) {
            currentSpeed = ghost.speed * 0.5;
        }

        if (Math.random() < 0.02 && !isGhostEaten(ghost)) {
            const directions = ['up', 'down', 'left', 'right'];
            ghost.direction = directions[Math.floor(Math.random() * directions.length)];
        }

        // If eaten, move toward center spawn point
        if (isGhostEaten(ghost)) {
            const centerX = LOGICAL_W / 2;
            const centerY = LOGICAL_H / 2 + cellSize;

            if (Math.abs(ghost.x - centerX) > 5 || Math.abs(ghost.y - centerY) > 5) {
                if (ghost.x < centerX) ghost.x += currentSpeed;
                else if (ghost.x > centerX) ghost.x -= currentSpeed;

                if (ghost.y < centerY) ghost.y += currentSpeed;
                else if (ghost.y > centerY) ghost.y -= currentSpeed;
            } else {
                if (ghost.color === '#FF0000') { ghost.x = 200; ghost.y = 150; }
                else if (ghost.color === '#00FFFF') { ghost.x = 350; ghost.y = 200; }
                else if (ghost.color === '#FF00FF') { ghost.x = 150; ghost.y = 300; }
                else if (ghost.color === '#FFFF00') { ghost.x = 450; ghost.y = 300; }

                ghost.eaten = false;
            }
            return;
        }

        const oldX = ghost.x;
        const oldY = ghost.y;

        switch (ghost.direction) {
            case 'up': ghost.y -= currentSpeed; break;
            case 'down': ghost.y += currentSpeed; break;
            case 'left': ghost.x -= currentSpeed; break;
            case 'right': ghost.x += currentSpeed; break;
        }

        if (ghost.x < -cellSize) ghost.x = LOGICAL_W + cellSize;
        else if (ghost.x > LOGICAL_W + cellSize) ghost.x = -cellSize;

        if (ghost.y < -cellSize) ghost.y = LOGICAL_H + cellSize;
        else if (ghost.y > LOGICAL_H + cellSize) ghost.y = -cellSize;

        if (!isValidPosition(ghost.x, ghost.y)) {
            ghost.x = oldX;
            ghost.y = oldY;
            const directions = ['up', 'down', 'left', 'right'];
            ghost.direction = directions[Math.floor(Math.random() * directions.length)];
        }
    });
}

// Check collisions
function checkCollisions() {
    // Power orb collection
    for (let i = powerOrbs.length - 1; i >= 0; i--) {
        const orb = powerOrbs[i];
        const dx = pacman.x - orb.x;
        const dy = pacman.y - orb.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < pacman.radius + orb.radius) {
            powerOrbs.splice(i, 1);
            const now = Date.now();
            if (!powerModeActive || now > powerModeEndTime) {
                powerModeActive = true;
                powerModeEndTime = now + POWER_UP_DURATION;
                SFX.play('powerup');
            }
            setTimeout(() => {
                if (!powerOrbs.some(o => o.x === orb.x && o.y === orb.y)) {
                    powerOrbs.push({
                        x: orb.x, y: orb.y, radius: POWER_ORB_RADIUS,
                        pulsePhase: Math.random() * Math.PI * 2
                    });
                }
            }, 10000);
        }
    }

    // Food collection
    for (let i = food.length - 1; i >= 0; i--) {
        const dot = food[i];
        const dx = pacman.x - dot.x;
        const dy = pacman.y - dot.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < pacman.radius + dot.radius) {
            food.splice(i, 1);
            score += 10;
            scoreElement.textContent = score;
            const now = Date.now();
            if (now - lastEatSound > 90) {
                SFX.play('eat');
                lastEatSound = now;
            }
        }
    }

    // Ghost collisions
    const now = Date.now();

    ghosts.forEach(ghost => {
        const dx = pacman.x - ghost.x;
        const dy = pacman.y - ghost.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < pacman.radius + ghost.radius) {
            if (isGhostEaten(ghost)) {
                // Already eaten, do nothing
            } else if (isGhostVulnerable(ghost)) {
                ghost.eaten = true;
                SFX.play('eatGhost');

                setTimeout(() => {
                    if (ghost.eaten) {
                        if (ghost.color === '#FF0000') { ghost.x = 200; ghost.y = 150; }
                        else if (ghost.color === '#00FFFF') { ghost.x = 350; ghost.y = 200; }
                        else if (ghost.color === '#FF00FF') { ghost.x = 150; ghost.y = 300; }
                        else if (ghost.color === '#FFFF00') { ghost.x = 450; ghost.y = 300; }
                        ghost.eaten = false;
                    }
                }, 4000);

                score += 200;
                scoreElement.textContent = score;
            } else {
                lives--;
                livesElement.textContent = lives;
                SFX.play('lifeLost');

                pacman.x = 50;
                pacman.y = 50;
                powerModeActive = false;

                if (lives <= 0) {
                    gameOver();
                }
            }
        }
    });

    if (powerModeActive && now > powerModeEndTime) {
        powerModeActive = false;
    }
}

// Game over
function gameOver() {
    gameRunning = false;
    SFX.music(null);
    SFX.play('gameover');

    const isNewHigh = score > highScore;
    if (isNewHigh) {
        highScore = score;
        try { localStorage.setItem('mrspacman_highscore', String(highScore)); } catch (e) {}
        highScoreElement.textContent = highScore;
    }

    finalScoreElement.textContent = score;
    newHighElement.style.display = isNewHigh ? 'block' : 'none';
    gameOverElement.style.display = 'block';
}

// Restart game
function restartGame() {
    score = 0;
    lives = 3;
    gameRunning = true;

    pacman.x = 50;
    pacman.y = 50;
    pacman.mouthPhase = 0;

    ghosts[0].x = 200; ghosts[0].y = 150;
    ghosts[1].x = 350; ghosts[1].y = 200;
    ghosts[2].x = 150; ghosts[2].y = 300;
    ghosts[3].x = 450; ghosts[3].y = 300;
    ghosts.forEach(g => { g.eaten = false; });

    powerModeActive = false;
    powerOrbs.length = 0;
    createPowerOrbs();

    scoreElement.textContent = score;
    livesElement.textContent = lives;
    gameOverElement.style.display = 'none';

    food.length = 0;
    createFood();

    SFX.music('mrspacman');
}

// Main game loop
function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    drawMaze();
    drawFood();
    drawPowerOrbs();
    drawPacman();
    drawGhosts();

    if (powerModeActive) {
        const now = Date.now();
        const timeLeft = Math.max(0, powerModeEndTime - now);
        const secondsLeft = (timeLeft / 1000).toFixed(1);

        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = 'bold 16px "Courier New", monospace';
        ctx.textAlign = 'center';
        if (timeLeft < 2000) {
            ctx.fillStyle = 'rgba(255, 60, 60, 0.95)';
            ctx.shadowColor = 'red';
            ctx.shadowBlur = 6;
        }
        ctx.fillText('POWER MODE: ' + secondsLeft + 's', LOGICAL_W / 2, 30);

        const pulse = Math.sin(now * 0.01) * 3;
        ctx.strokeStyle = 'rgba(255, 255, 0, 0.55)';
        ctx.lineWidth = 3;
        ctx.strokeRect(10 + pulse, 25 + pulse, LOGICAL_W - 20 - 2 * pulse, LOGICAL_H - 25 - 10);
        ctx.restore();
    }

    movePacman();
    moveGhosts();
    checkCollisions();

    requestAnimationFrame(gameLoop);
}

// Keyboard input
document.addEventListener('keydown', (e) => {
    switch (e.key) {
        case 'ArrowUp': pacman.direction = 'up'; break;
        case 'ArrowDown': pacman.direction = 'down'; break;
        case 'ArrowLeft': pacman.direction = 'left'; break;
        case 'ArrowRight': pacman.direction = 'right'; break;
    }
    if (e.key.startsWith('Arrow')) SFX.music('mrspacman');
});

// Touch d-pad
const container = document.querySelector('.game-container');

function setupTouchButton(btn, onStart, onEnd) {
    let active = false;
    const start = (e) => {
        e.preventDefault();
        active = true;
        btn.classList.add('active');
        onStart();
        SFX.music('mrspacman');
    };
    const end = (e) => {
        if (e) e.preventDefault();
        active = false;
        btn.classList.remove('active');
        onEnd();
    };
    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('touchcancel', end, { passive: false });
    btn.addEventListener('mousedown', start);
    btn.addEventListener('mouseup', end);
    btn.addEventListener('mouseleave', end);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    return {
        get active() { return active; },
        set active(v) { active = v; btn.classList.toggle('active', v); if (v) onStart(); else onEnd(); }
    };
}

const btnUp = setupTouchButton(document.getElementById('btn-up'), () => { pacman.direction = 'up'; }, () => {});
const btnDown = setupTouchButton(document.getElementById('btn-down'), () => { pacman.direction = 'down'; }, () => {});
const btnLeft = setupTouchButton(document.getElementById('btn-left'), () => { pacman.direction = 'left'; }, () => {});
const btnRight = setupTouchButton(document.getElementById('btn-right'), () => { pacman.direction = 'right'; }, () => {});

function markTouch() {
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (isCoarse) container.classList.add('has-controls');
}
window.addEventListener('touchstart', () => container.classList.add('has-controls'), { passive: true });
window.addEventListener('touchmove', () => container.classList.add('has-controls'), { passive: true, once: true });
markTouch();

// Prevent scrolling on arrow keys
window.addEventListener('keydown', function(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) > -1) {
        e.preventDefault();
    }
}, false);

// Restart button
restartButton.addEventListener('click', restartGame);
SFX.bindToggle('sfx-toggle');

// Initialize
function init() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    createPowerOrbs();
    createFood();
    gameLoop();
}

init();
