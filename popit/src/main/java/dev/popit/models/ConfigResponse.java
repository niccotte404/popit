package dev.popit.models;

import java.util.Map;

public record ConfigResponse(
        double spawnRatePerSec,
        double badBallChance,
        double bonusBallChance,
        int maxLives,
        Map<String, Integer> bonusDurations,
        Map<String, Integer> scores
) {}