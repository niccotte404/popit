const API_BASE = '';
const CLIENT_VERSION = '1.0.0';

const state = {
    sessionId: null,
    nickname: '',
    config: null,
    score: 0,
    lives: 3,
    maxLives: 3,
    running: false,
    paused: false,
    balls: [],
    particles: [],
    buffs: {
        doublePoints: { active: false, endTime: 0 },
        slowTime: { active: false, endTime: 0 },
        shield: { active: false, count: 0 }
    },
    events: [],
    lastEventFlush: 0,
    ballIdCounter: 0
};

let canvas, ctx;
let width, height;
let lastTime = 0;
let spawnAccumulator = 0;

const BALL_TYPES = {
    normal: {
        color: '#00f5ff',
        glow: 'rgba(0, 245, 255, 0.6)',
        points: 1,
        radius: 25
    },
    bad: {
        color: '#ff3366',
        glow: 'rgba(255, 51, 102, 0.6)',
        icon: '☠',
        radius: 28
    },
    doublePoints: {
        color: '#ffff00',
        glow: 'rgba(255, 255, 0, 0.6)',
        icon: '×2',
        radius: 30
    },
    slowTime: {
        color: '#00ffaa',
        glow: 'rgba(0, 255, 170, 0.6)',
        icon: '⏱',
        radius: 30
    },
    shield: {
        color: '#39ff14',
        glow: 'rgba(57, 255, 20, 0.6)',
        icon: '🛡',
        radius: 30
    },
    bomb: {
        color: '#ff6b00',
        glow: 'rgba(255, 107, 0, 0.6)',
        icon: '💥',
        radius: 32
    },
    heal: {
        color: '#ff69b4',
        glow: 'rgba(255, 105, 180, 0.6)',
        icon: '❤',
        radius: 28
    }
};

const BONUS_TYPES = ['doublePoints', 'slowTime', 'shield', 'bomb', 'heal'];

async function api(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (body) options.body = JSON.stringify(body);
    
    const res = await fetch(API_BASE + endpoint, options);
    return res.json();
}

async function startSession() {
    showLoading(true);
    try {
        const data = await api('/session', 'POST', {
            nickname: state.nickname,
            clientVersion: CLIENT_VERSION
        });
        state.sessionId = data.sessionId;
        
        // Get config
        state.config = await api('/config');
        state.maxLives = state.config.maxLives || 3;
        
        showLoading(false);
        return true;
    } catch (e) {
        console.error('Failed to start session:', e);
        showLoading(false);
        alert('Failed to connect to server. Please try again.');
        return false;
    }
}

async function submitScore() {
    try {
        const data = await api('/score', 'POST', {
            sessionId: state.sessionId,
            score: state.score
        });
        return data;
    } catch (e) {
        console.error('Failed to submit score:', e);
        return { rank: '?', best: state.score };
    }
}

async function flushEvents() {
    if (state.events.length === 0) return;
    
    const events = [...state.events];
    state.events = [];
    
    try {
        await api('/events', 'POST', {
            sessionId: state.sessionId,
            events
        });
    } catch (e) {
        console.error('Failed to send events:', e);
    }
}

async function getLeaderboard() {
    try {
        const data = await api('/leaderboard?limit=10');
        return data.items || [];
    } catch (e) {
        console.error('Failed to get leaderboard:', e);
        return [];
    }
}

function addEvent(type, data = {}) {
    state.events.push({
        t: Date.now(),
        type,
        ...data
    });
    
    if (state.events.length >= 15 || Date.now() - state.lastEventFlush > 5000) {
        flushEvents();
        state.lastEventFlush = Date.now();
    }
}


function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    
    resize();
    window.addEventListener('resize', resize);
    
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', handleTouch, { passive: false });
    
    document.getElementById('start-btn').addEventListener('click', handleStart);
    document.getElementById('restart-btn').addEventListener('click', handleRestart);
    document.getElementById('menu-btn').addEventListener('click', handleMenu);
    document.getElementById('leaderboard-btn').addEventListener('click', handleShowLeaderboard);
    document.getElementById('back-btn').addEventListener('click', handleBack);
    
    document.getElementById('nickname').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleStart();
    });
    
    requestAnimationFrame(gameLoop);
}

function resize() {
    const container = document.getElementById('game-container');
    width = canvas.width = container.clientWidth;
    height = canvas.height = container.clientHeight;
}

function resetGame() {
    state.score = 0;
    state.lives = state.maxLives;
    state.balls = [];
    state.particles = [];
    state.events = [];
    state.buffs.doublePoints = { active: false, endTime: 0 };
    state.buffs.slowTime = { active: false, endTime: 0 };
    state.buffs.shield = { active: false, count: 0 };
    spawnAccumulator = 0;
    updateHUD();
}

function spawnBall() {
    const config = state.config || {};
    const badChance = config.badBallChance || 0.15;
    const bonusChance = config.bonusBallChance || 0.10;
    
    let kind = 'normal';
    const roll = Math.random();
    
    if (roll < badChance) {
        kind = 'bad';
    } else if (roll < badChance + bonusChance) {
        kind = BONUS_TYPES[Math.floor(Math.random() * BONUS_TYPES.length)];
    }
    
    const type = BALL_TYPES[kind];
    const radius = type.radius;
    const x = radius + Math.random() * (width - radius * 2);
    
    let baseSpeed = 80 + Math.random() * 60;
    if (state.buffs.slowTime.active) {
        baseSpeed *= 0.5;
    }
    
    const ball = {
        id: `b${++state.ballIdCounter}`,
        kind,
        x,
        y: height + radius,
        radius,
        speed: baseSpeed,
        wobbleOffset: Math.random() * Math.PI * 2,
        wobbleSpeed: 1 + Math.random() * 2,
        wobbleAmount: 20 + Math.random() * 30,
        scale: 1,
        opacity: 1
    };
    
    state.balls.push(ball);
    addEvent('SPAWN', { ballId: ball.id, kind });
}

function popBall(ball, wasClicked = false) {
    const type = BALL_TYPES[ball.kind];
    for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12;
        const speed = 100 + Math.random() * 150;
        state.particles.push({
            x: ball.x,
            y: ball.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 4 + Math.random() * 4,
            color: type.color,
            life: 1
        });
    }
    
    const idx = state.balls.indexOf(ball);
    if (idx > -1) state.balls.splice(idx, 1);
}

function handleBallTap(ball) {
    const kind = ball.kind;
    
    if (kind === 'normal') {
        let points = 1;
        if (state.buffs.doublePoints.active) points *= 2;
        state.score += points;
        addEvent('TAP', { ballId: ball.id, hit: true });
        popBall(ball, true);
        
    } else if (kind === 'bad') {
        if (state.buffs.shield.active && state.buffs.shield.count > 0) {
            state.buffs.shield.count--;
            if (state.buffs.shield.count === 0) state.buffs.shield.active = false;
        } else {
            state.lives--;
        }
        addEvent('TAP', { ballId: ball.id, hit: true });
        popBall(ball, true);
        
    } else if (kind === 'doublePoints') {
        const duration = (state.config?.bonusDurations?.doublePoints || 10) * 1000;
        state.buffs.doublePoints = { active: true, endTime: Date.now() + duration };
        addEvent('BONUS_PICK', { kind: 'doublePoints' });
        popBall(ball, true);
        
    } else if (kind === 'slowTime') {
        const duration = (state.config?.bonusDurations?.slowTime || 5) * 1000;
        state.buffs.slowTime = { active: true, endTime: Date.now() + duration };
        state.balls.forEach(b => b.speed *= 0.5);
        addEvent('BONUS_PICK', { kind: 'slowTime' });
        popBall(ball, true);
        
    } else if (kind === 'shield') {
        state.buffs.shield = { active: true, count: 1 };
        addEvent('BONUS_PICK', { kind: 'shield' });
        popBall(ball, true);
        
    } else if (kind === 'bomb') {
        const normalBalls = state.balls.filter(b => b.kind === 'normal');
        let points = normalBalls.length;
        if (state.buffs.doublePoints.active) points *= 2;
        state.score += points;
        normalBalls.forEach(b => popBall(b, true));
        addEvent('BONUS_PICK', { kind: 'bomb' });
        popBall(ball, true);
        
    } else if (kind === 'heal') {
        if (state.lives < state.maxLives) state.lives++;
        addEvent('BONUS_PICK', { kind: 'heal' });
        popBall(ball, true);
    }
    
    updateHUD();
    
    if (state.lives <= 0) {
        endGame();
    }
}

function handleMiss(ball) {
    if (ball.kind === 'normal') {
        if (state.buffs.shield.active && state.buffs.shield.count > 0) {
            state.buffs.shield.count--;
            if (state.buffs.shield.count === 0) state.buffs.shield.active = false;
        } else {
            state.lives--;
        }
        addEvent('MISS', { ballId: ball.id });
        updateHUD();
        
        if (state.lives <= 0) {
            endGame();
        }
    }
    
    const idx = state.balls.indexOf(ball);
    if (idx > -1) state.balls.splice(idx, 1);
}

async function endGame() {
    state.running = false;
    await flushEvents();
    
    const result = await submitScore();
    
    document.getElementById('final-score').textContent = state.score;
    document.getElementById('rank').textContent = `#${result.rank}`;
    document.getElementById('best-score').textContent = result.best;
    
    showOverlay('gameover');
}


function update(dt) {
    if (!state.running) return;
    
    const config = state.config || {};
    const spawnRate = config.spawnRatePerSec || 1.8;
    
    spawnAccumulator += dt;
    const spawnInterval = 1 / spawnRate;
    while (spawnAccumulator >= spawnInterval) {
        spawnBall();
        spawnAccumulator -= spawnInterval;
    }
    
    const now = Date.now();
    if (state.buffs.doublePoints.active && now > state.buffs.doublePoints.endTime) {
        state.buffs.doublePoints.active = false;
        updateHUD();
    }
    if (state.buffs.slowTime.active && now > state.buffs.slowTime.endTime) {
        state.buffs.slowTime.active = false;
        state.balls.forEach(b => b.speed *= 2);
        updateHUD();
    }
    
    for (let i = state.balls.length - 1; i >= 0; i--) {
        const ball = state.balls[i];
        
        ball.y -= ball.speed * dt;
        
        ball.wobbleOffset += ball.wobbleSpeed * dt;
        ball.x += Math.sin(ball.wobbleOffset) * ball.wobbleAmount * dt;
        
        ball.x = Math.max(ball.radius, Math.min(width - ball.radius, ball.x));
        
        if (ball.y < -ball.radius) {
            handleMiss(ball);
        }
    }
    
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 300 * dt;
        p.life -= dt * 2;
        
        if (p.life <= 0) {
            state.particles.splice(i, 1);
        }
    }
}

function render() {
    ctx.clearRect(0, 0, width, height);
    
    state.particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
    
    state.balls.forEach(ball => {
        const type = BALL_TYPES[ball.kind];
        
        const gradient = ctx.createRadialGradient(
            ball.x, ball.y, 0,
            ball.x, ball.y, ball.radius * 1.5
        );
        gradient.addColorStop(0, type.glow);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius * 1.5, 0, Math.PI * 2);
        ctx.fill();
        
        const ballGradient = ctx.createRadialGradient(
            ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, 0,
            ball.x, ball.y, ball.radius
        );
        ballGradient.addColorStop(0, '#fff');
        ballGradient.addColorStop(0.3, type.color);
        ballGradient.addColorStop(1, shadeColor(type.color, -30));
        
        ctx.fillStyle = ballGradient;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = type.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        if (type.icon) {
            ctx.fillStyle = '#fff';
            ctx.font = `bold ${ball.radius * 0.8}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(type.icon, ball.x, ball.y);
        }
    });
}

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;
    
    update(dt);
    render();
    
    requestAnimationFrame(gameLoop);
}

function handleClick(e) {
    if (!state.running) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    checkBallHit(x, y);
}

function handleTouch(e) {
    e.preventDefault();
    if (!state.running) return;
    
    const rect = canvas.getBoundingClientRect();
    for (const touch of e.changedTouches) {
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        checkBallHit(x, y);
    }
}

function checkBallHit(x, y) {
    for (let i = 0; i < state.balls.length; i++) {
        const ball = state.balls[i];
        const dx = x - ball.x;
        const dy = y - ball.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist <= ball.radius * 1.2) {
            handleBallTap(ball);
            return;
        }
    }
}

function updateHUD() {
    document.getElementById('score').textContent = state.score;
    
    const livesContainer = document.getElementById('lives');
    livesContainer.innerHTML = '';
    for (let i = 0; i < state.maxLives; i++) {
        const life = document.createElement('div');
        life.className = 'life' + (i >= state.lives ? ' lost' : '');
        livesContainer.appendChild(life);
    }
    
    const buffsContainer = document.getElementById('buffs');
    buffsContainer.innerHTML = '';
    
    if (state.buffs.doublePoints.active) {
        const remaining = Math.ceil((state.buffs.doublePoints.endTime - Date.now()) / 1000);
        const buff = createBuffElement('double-points', '×2', remaining);
        buffsContainer.appendChild(buff);
    }
    
    if (state.buffs.slowTime.active) {
        const remaining = Math.ceil((state.buffs.slowTime.endTime - Date.now()) / 1000);
        const buff = createBuffElement('slow-time', '⏱', remaining);
        buffsContainer.appendChild(buff);
    }
    
    if (state.buffs.shield.active) {
        const buff = createBuffElement('shield', '🛡', '');
        buffsContainer.appendChild(buff);
    }
}

function createBuffElement(className, icon, time) {
    const div = document.createElement('div');
    div.className = `buff ${className}`;
    div.innerHTML = `<span>${icon}</span>${time ? `<span>${time}s</span>` : ''}`;
    return div;
}

function showOverlay(name) {
    document.querySelectorAll('.overlay').forEach(o => o.classList.remove('active'));
    document.getElementById(`${name}-overlay`)?.classList.add('active');
}

function showLoading(show) {
    document.getElementById('loading').classList.toggle('active', show);
}

async function renderLeaderboard() {
    showLoading(true);
    const items = await getLeaderboard();
    showLoading(false);
    
    const list = document.getElementById('leaderboard-list');
    list.innerHTML = '';
    
    if (items.length === 0) {
        list.innerHTML = '<div class="leaderboard-item"><span style="color: var(--text-dim)">No scores yet. Be the first!</span></div>';
        return;
    }
    
    items.forEach((item, i) => {
        const div = document.createElement('div');
        div.className = 'leaderboard-item';
        if (i === 0) div.classList.add('top-1');
        if (i === 1) div.classList.add('top-2');
        if (i === 2) div.classList.add('top-3');
        
        div.innerHTML = `
            <span class="lb-rank">${i + 1}</span>
            <span class="lb-name">${escapeHtml(item.nickname)}</span>
            <span class="lb-score">${item.score}</span>
        `;
        list.appendChild(div);
    });
}

async function handleStart() {
    const input = document.getElementById('nickname');
    state.nickname = input.value.trim() || 'PLAYER';
    
    const success = await startSession();
    if (!success) return;
    
    resetGame();
    showOverlay(null);
    state.running = true;
    
    setInterval(() => {
        if (state.running) updateHUD();
    }, 100);
}

async function handleRestart() {
    const success = await startSession();
    if (!success) return;
    
    resetGame();
    showOverlay(null);
    state.running = true;
}

function handleMenu() {
    showOverlay('menu');
}

async function handleShowLeaderboard() {
    showOverlay('leaderboard');
    await renderLeaderboard();
}

function handleBack() {
    showOverlay('menu');
}

function shadeColor(color, percent) {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, Math.min(255, (num >> 16) + amt));
    const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
    const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', init);