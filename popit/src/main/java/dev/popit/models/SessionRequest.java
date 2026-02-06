package dev.popit.models;

public record SessionRequest(
        String nickname,
        String clientVersion
) {}