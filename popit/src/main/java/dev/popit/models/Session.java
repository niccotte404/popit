package dev.popit.models;

public record Session(
        String sessionId,
        String nickname,
        long startedAt,
        Long finishedAt,
        int score,
        String clientVersion
) {}