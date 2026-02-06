package dev.popit.models;

public record SessionResponse(
        String sessionId,
        long serverTime
) {}