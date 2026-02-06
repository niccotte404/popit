package dev.popit.models;

public record ScoreRequest(
        String sessionId,
        int score,
        Integer maxCombo,
        Integer gameTime
) {}
