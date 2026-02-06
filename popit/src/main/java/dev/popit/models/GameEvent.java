package dev.popit.models;

public record GameEvent(
        long t,
        Long gt, // game time
        String type,
        String ballId,
        String kind, // ball type
        Boolean hit, // event
        Integer points,
        Integer combo,
        String skin
) {}