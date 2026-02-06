import { eventBus, Events } from '../core/eventbus.js';

export class RenderSystem {

    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.balls = [];
        this.particles = [];
        this.floatingTexts = [];
        
        this.comboState = null;
        
        this.gameTime = 0;
    }

    resize(width, height) {
        this.width = this.canvas.width = width;
        this.height = this.canvas.height = height;
    }

    setEntities({ balls, particles, floatingTexts }) {
        this.balls = balls || this.balls;
        this.particles = particles || this.particles;
        this.floatingTexts = floatingTexts || this.floatingTexts;
    }

    setComboState(comboState) {
        this.comboState = comboState;
    }

    setGameTime(time) {
        this.gameTime = time;
    }

    render() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        this._renderParticles();
        this._renderBalls();
        this._renderFloatingTexts();
        this._renderComboMeter();
    }

    _renderParticles() {
        for (const p of this.particles) {
            if (!p.alive) continue;
            
            this.ctx.globalAlpha = p.life;
            this.ctx.fillStyle = p.color;
            
            if (p.sparkle) {
                this._renderSparkle(p);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }
        this.ctx.globalAlpha = 1;
    }

    _renderSparkle(p) {
        this.ctx.save();
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.life * Math.PI);
        this.ctx.beginPath();
        
        for (let i = 0; i < 4; i++) {
            const angle = (Math.PI / 2) * i;
            this.ctx.lineTo(
                Math.cos(angle) * p.radius * p.life,
                Math.sin(angle) * p.radius * p.life
            );
            this.ctx.lineTo(
                Math.cos(angle + Math.PI / 4) * p.radius * 0.4 * p.life,
                Math.sin(angle + Math.PI / 4) * p.radius * 0.4 * p.life
            );
        }
        
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.restore();
    }

    _renderBalls() {
        for (const ball of this.balls) {
            if (!ball.alive) continue;
            this._renderBall(ball);
        }
    }

    _renderBall(ball) {
        const ctx = this.ctx;
        const color = ball.getCurrentColor(this.gameTime);
        const glow = ball.getCurrentGlow(this.gameTime);
        
        ctx.globalAlpha = ball.getFlickerAlpha();
        
        const glowGradient = ctx.createRadialGradient(
            ball.x, ball.y, 0,
            ball.x, ball.y, ball.radius * 1.5
        );
        glowGradient.addColorStop(0, glow);
        glowGradient.addColorStop(1, 'transparent');
        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius * 1.5, 0, Math.PI * 2);
        ctx.fill();
        
        const bodyGradient = ctx.createRadialGradient(
            ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, 0,
            ball.x, ball.y, ball.radius
        );
        bodyGradient.addColorStop(0, '#fff');
        bodyGradient.addColorStop(0.3, color);
        bodyGradient.addColorStop(1, this._shadeColor(color, -30));
        
        ctx.fillStyle = bodyGradient;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = color;
        ctx.lineWidth = ball.hasRareSkin() ? 3 : 2;
        ctx.stroke();
        
        if (ball.effects?.sparkle) {
            this._renderBallSparkles(ball);
        }
        
        if (ball.icon && !ball.hasRareSkin()) {
            this._renderBallIcon(ball, ball.icon);
        } else if (ball.hasRareSkin()) {
            this._renderBallIcon(ball, '★');
        }
        
        ctx.globalAlpha = 1;
    }

    _renderBallSparkles(ball) {
        const ctx = this.ctx;
        const sparkleCount = 3;
        
        for (let i = 0; i < sparkleCount; i++) {
            const angle = this.gameTime * 2 + (Math.PI * 2 / sparkleCount) * i;
            const sx = ball.x + Math.cos(angle) * ball.radius * 0.6;
            const sy = ball.y + Math.sin(angle) * ball.radius * 0.6;
            
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(sx, sy, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _renderBallIcon(ball, icon) {
        const ctx = this.ctx;
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${ball.radius * (ball.hasRareSkin() ? 0.5 : 0.8)}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, ball.x, ball.y);
    }

    _renderFloatingTexts() {
        for (const ft of this.floatingTexts) {
            if (!ft.alive) continue;
            
            this.ctx.globalAlpha = ft.life;
            this.ctx.fillStyle = ft.color;
            this.ctx.font = `bold ${ft.size}px Orbitron, monospace`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(ft.text, ft.x, ft.y);
        }
        this.ctx.globalAlpha = 1;
    }

    _renderComboMeter() {
        if (!this.comboState || this.comboState.combo <= 0) return;
        
        const ctx = this.ctx;
        const x = this.width - 70;
        const y = 120;
        const radius = 35;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
        ctx.fill();
        
        const progress = this.comboState.timerProgress;
        ctx.strokeStyle = this.comboState.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();
        
        ctx.fillStyle = this.comboState.color;
        ctx.font = 'bold 24px Orbitron, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.comboState.combo, x, y - 5);
        
        ctx.font = 'bold 12px Orbitron, monospace';
        ctx.fillText(`×${this.comboState.multiplier}`, x, y + 15);
    }

    _shadeColor(color, percent) {
        if (color.startsWith('hsl')) return color;
        
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = Math.max(0, Math.min(255, (num >> 16) + amt));
        const G = Math.max(0, Math.min(255, ((num >> 8) & 0xFF) + amt));
        const B = Math.max(0, Math.min(255, (num & 0xFF) + amt));
        
        return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
    }
}