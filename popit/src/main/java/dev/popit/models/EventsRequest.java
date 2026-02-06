package dev.popit.models;

import java.util.List;

public record EventsRequest(
        String sessionId,
        List<GameEvent> events
) {}