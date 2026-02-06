package dev.popit.models;

import java.util.List;

public record LeaderboardResponse(
        List<LeaderboardItem> items
) {}