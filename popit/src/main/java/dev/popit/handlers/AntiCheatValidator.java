package dev.popit.handlers;

import dev.popit.models.GameEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.*;


public class AntiCheatValidator {
    private static final Logger log = LoggerFactory.getLogger(AntiCheatValidator.class);

    private static final double MAX_TAPS_PER_SECOND = 15.0;
    private static final double MAX_ACCURACY = 0.98;
    private static final double MAX_POINTS_PER_SECOND = 25.0;
    private static final double MIN_REACTION_TIME_MS = 80;
    private static final double MAX_COMBO_MULTIPLIER = 3.0;
    private static final double RARE_SKIN_MULTIPLIER = 10.0;
    private static final int SPAWN_RATE_BASE = 2;
    private static final int MAX_SPAWN_RATE = 5;

    public record ValidationResult(
            boolean valid,
            int maxPossibleScore,
            List<String> violations
    ) {}


    public ValidationResult validate(int claimedScore, int gameTimeSeconds, List<GameEvent> events) {
        List<String> violations = new ArrayList<>();

        if (events == null || events.isEmpty()) {
            if (claimedScore > 50) {
                violations.add("No telemetry data for high score");
                return new ValidationResult(false, 50, violations);
            }
            return new ValidationResult(true, claimedScore, violations);
        }

        Stats stats = analyzeEvents(events, gameTimeSeconds);

        if (stats.tapsPerSecond > MAX_TAPS_PER_SECOND) {
            violations.add(String.format("Tap rate too high: %.1f/sec (max: %.1f)",
                    stats.tapsPerSecond, MAX_TAPS_PER_SECOND));
        }

        if (stats.accuracy > MAX_ACCURACY && stats.totalTaps > 20) {
            violations.add(String.format("Accuracy too high: %.1f%% (max: %.1f%%)",
                    stats.accuracy * 100, MAX_ACCURACY * 100));
        }

        if (stats.avgReactionTime < MIN_REACTION_TIME_MS && stats.totalTaps > 10) {
            violations.add(String.format("Reaction time too fast: %.0fms (min: %.0fms)",
                    stats.avgReactionTime, MIN_REACTION_TIME_MS));
        }

        int maxPossibleScore = calculateMaxPossibleScore(gameTimeSeconds, stats);

        if (claimedScore > maxPossibleScore * 1.2) {
            violations.add(String.format("Score exceeds maximum: %d (max possible: %d)",
                    claimedScore, maxPossibleScore));
        }

        double pointsPerSecond = (double) claimedScore / Math.max(1, gameTimeSeconds);
        if (pointsPerSecond > MAX_POINTS_PER_SECOND) {
            violations.add(String.format("Points/sec too high: %.1f (max: %.1f)",
                    pointsPerSecond, MAX_POINTS_PER_SECOND));
        }

        if (stats.suspiciousTimeGaps > 3) {
            violations.add(String.format("Suspicious time gaps detected: %d", stats.suspiciousTimeGaps));
        }

        if (stats.spawnCount > 0) {
            double tapToSpawnRatio = (double) stats.normalTaps / stats.spawnCount;
            if (tapToSpawnRatio > 0.95 && stats.spawnCount > 20) {
                violations.add(String.format("Tap/spawn ratio suspicious: %.2f", tapToSpawnRatio));
            }
        }

        boolean isValid = violations.isEmpty();

        if (!isValid) {
            log.warn("Anti-cheat violations for score {}: {}", claimedScore, violations);
        }

        return new ValidationResult(isValid, maxPossibleScore, violations);
    }

    private Stats analyzeEvents(List<GameEvent> events, int gameTimeSeconds) {
        Stats stats = new Stats();

        long firstEventTime = 0;
        long lastEventTime = 0;
        long lastTapTime = 0;
        List<Long> reactionTimes = new ArrayList<>();
        Map<String, Long> spawnTimes = new HashMap<>();

        for (GameEvent event : events) {
            long t = event.gt() != null ? event.gt() : event.t();

            if (firstEventTime == 0) firstEventTime = t;
            lastEventTime = t;

            switch (event.type()) {
                case "SPAWN" -> {
                    stats.spawnCount++;
                    if (event.ballId() != null) {
                        spawnTimes.put(event.ballId(), t);
                    }
                }
                case "TAP" -> {
                    stats.totalTaps++;
                    if (Boolean.TRUE.equals(event.hit())) {
                        stats.successfulTaps++;
                        if ("normal".equals(event.kind()) || event.kind() == null) {
                            stats.normalTaps++;
                        }

                        if (event.ballId() != null && spawnTimes.containsKey(event.ballId())) {
                            long spawnTime = spawnTimes.get(event.ballId());
                            long reaction = t - spawnTime;
                            if (reaction > 0 && reaction < 10000) { // Sanity check
                                reactionTimes.add(reaction);
                            }
                        }
                    }

                    if (lastTapTime > 0 && t - lastTapTime < 30) { // < 30ms between taps
                        stats.suspiciousTimeGaps++;
                    }
                    lastTapTime = t;
                }
                case "MISS" -> stats.missCount++;
                case "BONUS_PICK" -> {
                    stats.bonusCount++;
                    if ("doublePoints".equals(event.kind())) stats.doublePointsCount++;
                    if ("bomb".equals(event.kind())) stats.bombCount++;
                }
            }

            if (lastEventTime > 0 && t - lastEventTime > 10000) { // > 10 sec gap
                stats.suspiciousTimeGaps++;
            }
        }

        double duration = Math.max(1, (lastEventTime - firstEventTime) / 1000.0);
        stats.tapsPerSecond = stats.totalTaps / duration;
        stats.accuracy = stats.totalTaps > 0 ? (double) stats.successfulTaps / stats.totalTaps : 0;

        if (!reactionTimes.isEmpty()) {
            stats.avgReactionTime = reactionTimes.stream()
                    .mapToLong(Long::longValue)
                    .average()
                    .orElse(500);
        }

        return stats;
    }

    private int calculateMaxPossibleScore(int gameTimeSeconds, Stats stats) {
        double avgSpawnRate = SPAWN_RATE_BASE + (MAX_SPAWN_RATE - SPAWN_RATE_BASE) *
                Math.log(1 + gameTimeSeconds / 60.0) / Math.log(3);

        int maxSpawns = (int) (gameTimeSeconds * avgSpawnRate);

        double basePoints = maxSpawns * 0.75; // ~75% are normal balls

        // max combo multiplier
        basePoints *= MAX_COMBO_MULTIPLIER;

        basePoints *= 1.2;

        basePoints *= 1.05;

        basePoints += stats.bombCount * 10;

        basePoints *= 1.3;

        return (int) Math.ceil(basePoints);
    }

    private static class Stats {
        int spawnCount = 0;
        int totalTaps = 0;
        int successfulTaps = 0;
        int normalTaps = 0;
        int missCount = 0;
        int bonusCount = 0;
        int doublePointsCount = 0;
        int bombCount = 0;
        int suspiciousTimeGaps = 0;
        double tapsPerSecond = 0;
        double accuracy = 0;
        double avgReactionTime = 500;
    }
}