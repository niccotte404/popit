export class GameLoop {
    constructor() {
        this.isRunning = false;
        this.lastTime = 0;
        this.frameId = null;
        this.updateCallbacks = [];
        this.renderCallbacks = [];
        
        this.fps = 0;
        this.frameCount = 0;
        this.fpsTime = 0;
        
        this._tick = this._tick.bind(this);
    }

    onUpdate(callback) {
        this.updateCallbacks.push(callback);
        return () => {
            const idx = this.updateCallbacks.indexOf(callback);
            if (idx > -1) this.updateCallbacks.splice(idx, 1);
        };
    }

    onRender(callback) {
        this.renderCallbacks.push(callback);
        return () => {
            const idx = this.renderCallbacks.indexOf(callback);
            if (idx > -1) this.renderCallbacks.splice(idx, 1);
        };
    }

    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.lastTime = performance.now();
        this.frameId = requestAnimationFrame(this._tick);
    }

    stop() {
        this.isRunning = false;
        if (this.frameId) {
            cancelAnimationFrame(this.frameId);
            this.frameId = null;
        }
    }

    _tick(timestamp) {
        if (!this.isRunning) return;

        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
        this.lastTime = timestamp;

        this._updateFPS(timestamp);

        for (const callback of this.updateCallbacks) {
            callback(dt);
        }

        for (const callback of this.renderCallbacks) {
            callback();
        }

        this.frameId = requestAnimationFrame(this._tick);
    }

    _updateFPS(timestamp) {
        this.frameCount++;
        
        if (timestamp - this.fpsTime >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.fpsTime = timestamp;
        }
    }

    getFPS() {
        return this.fps;
    }
}