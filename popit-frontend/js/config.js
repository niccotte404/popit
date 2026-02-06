export const API_BASE = '';
export const CLIENT_VERSION = '2.0.0';

export const BALL_TYPES = {
    normal: {
        color: '#00f5ff',
        glow: 'rgba(0, 245, 255, 0.6)',
        radius: 25,
        sound: 'pop'
    },
    bad: {
        color: '#ff3366',
        glow: 'rgba(255, 51, 102, 0.6)',
        icon: '☠',
        radius: 28,
        sound: 'bad'
    },
    doublePoints: {
        color: '#ffff00',
        glow: 'rgba(255, 255, 0, 0.6)',
        icon: '×2',
        radius: 30,
        sound: 'bonus'
    },
    slowTime: {
        color: '#00ffaa',
        glow: 'rgba(0, 255, 170, 0.6)',
        icon: '⏱',
        radius: 30,
        sound: 'bonus'
    },
    shield: {
        color: '#39ff14',
        glow: 'rgba(57, 255, 20, 0.6)',
        icon: '🛡',
        radius: 30,
        sound: 'bonus'
    },
    bomb: {
        color: '#ff6b00',
        glow: 'rgba(255, 107, 0, 0.6)',
        icon: '💥',
        radius: 32,
        sound: 'bonus'
    },
    heal: {
        color: '#ff69b4',
        glow: 'rgba(255, 105, 180, 0.6)',
        icon: '❤',
        radius: 28,
        sound: 'bonus'
    }
};

export const RARE_SKINS = {
    golden: {
        name: 'Golden',
        color: '#ffd700',
        glow: 'rgba(255, 215, 0, 0.8)',
        particleColor: '#ffec8b',
        multiplier: 5,
        sound: 'rare',
        effects: { trail: true }
    },
    rainbow: {
        name: 'Rainbow',
        color: 'rainbow',
        glow: 'rgba(255, 255, 255, 0.6)',
        particleColor: '#ffffff',
        multiplier: 3,
        sound: 'rare',
        effects: {}
    },
    diamond: {
        name: 'Diamond',
        color: '#b9f2ff',
        glow: 'rgba(185, 242, 255, 0.9)',
        particleColor: '#e0ffff',
        multiplier: 10,
        sound: 'rare',
        effects: { sparkle: true }
    },
    neon: {
        name: 'Neon',
        color: '#ff00ff',
        glow: 'rgba(255, 0, 255, 0.8)',
        particleColor: '#ff77ff',
        multiplier: 2,
        sound: 'rare',
        effects: { flicker: true }
    }
};

export const BONUS_TYPES = ['doublePoints', 'slowTime', 'shield', 'bomb', 'heal'];

export const GAMEPLAY = {
    RARE_SKIN_CHANCE: 0.01,
    COMBO_TIMEOUT: 2.0,
    HIT_TOLERANCE: 1.2,
    
    DIFFICULTY: {
        BASE_TIME: 30,
        MAX_SPAWN_RATE: 4.5,
        MAX_SPEED_MULT: 2.5,
        MAX_BAD_CHANCE: 0.30
    },
    
    COMBO_THRESHOLDS: [
        { min: 0, mult: 1.0 },
        { min: 5, mult: 1.5 },
        { min: 10, mult: 2.0 },
        { min: 20, mult: 2.5 },
        { min: 30, mult: 3.0 }
    ]
};

// Colors for combo meter
export const COMBO_COLORS = {
    1.0: '#00f5ff',
    1.5: '#00ff00',
    2.0: '#ffff00',
    2.5: '#ff6600',
    3.0: '#ff00ff'
};