package dev.popit.models;

public record LeaderboardItem(
        String nickname,
        int score,
        long when,
        boolean validated
) {}