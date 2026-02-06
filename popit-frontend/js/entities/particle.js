export class Particle {

    constructor({ x, y, vx, vy, radius, color, sparkle = false }) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.radius = radius;
        this.color = color;
        this.sparkle = sparkle;
        this.life = 1.0;
        this.alive = true;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += 300 * dt;
        this.life -= dt * 2;
        
        if (this.life <= 0) {
            this.alive = false;
        }
    }
}

export class FloatingText {
    
    constructor({ text, x, y, color, size = 24 }) {
        this.text = text;
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.life = 1.0;
        this.vy = -60;
        this.alive = true;
    }

    update(dt) {
        this.y += this.vy * dt;
        this.life -= dt * 1.5;
        
        if (this.life <= 0) {
            this.alive = false;
        }
    }
}

export class ParticleFactory {
    static createExplosion(x, y, color, count = 12, sparkle = false) {
        const particles = [];
        
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const speed = 100 + Math.random() * 150;
            
            particles.push(new Particle({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: (sparkle ? 6 : 4) + Math.random() * 4,
                color,
                sparkle
            }));
        }
        
        return particles;
    }

    static createTrail(x, y, color) {
        return new Particle({
            x: x + (Math.random() - 0.5) * 20,
            y: y,
            vx: (Math.random() - 0.5) * 20,
            vy: 20 + Math.random() * 20,
            radius: 3 + Math.random() * 3,
            color,
            sparkle: false
        });
    }
}