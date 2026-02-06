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