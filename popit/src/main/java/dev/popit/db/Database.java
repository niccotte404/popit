package dev.popit.db;

import dev.popit.models.LeaderboardItem;
import dev.popit.models.Session;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class Database {
    private static final Logger log = LoggerFactory.getLogger(Database.class);
    private static final String DB_FILE = "popit_game.db";

    private final Connection connection;

    public Database() {
        this(DB_FILE);
    }

    public Database(String dbPath) {
        try {
            String url = "jdbc:sqlite:" + dbPath;
            this.connection = DriverManager.getConnection(url);
            initTables();
            log.info("Database initialized: {}", dbPath);
        } catch (SQLException e) {
            log.error("Failed to initialize database", e);
            throw new RuntimeException("Database initialization failed", e);
        }
    }

    private void initTables() throws SQLException {
        try (Statement stmt = connection.createStatement()) {
            stmt.execute("""
                CREATE TABLE IF NOT EXISTS sessions (
                    sessionId TEXT PRIMARY KEY,
                    nickname TEXT NOT NULL,
                    startedAt INTEGER NOT NULL,
                    finishedAt INTEGER,
                    score INTEGER DEFAULT 0,
                    clientVersion TEXT
                )
            """);

            stmt.execute("""
                CREATE TABLE IF NOT EXISTS scores (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    nickname TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    recorded_at INTEGER NOT NULL,
                    validated INTEGER DEFAULT 1
                )
            """);

            stmt.execute("""
                CREATE INDEX IF NOT EXISTS idx_scores_score 
                ON scores(score DESC)
            """);

            stmt.execute("""
                CREATE INDEX IF NOT EXISTS idx_scores_nickname 
                ON scores(nickname)
            """);

            log.debug("Database tables initialized");
        }
    }

    public void createSession(String sessionId, String nickname, String clientVersion) {
        String sql = """
            INSERT INTO sessions (sessionId, nickname, startedAt, clientVersion)
            VALUES (?, ?, ?, ?)
        """;

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setString(1, sessionId);
            pstmt.setString(2, nickname);
            pstmt.setLong(3, System.currentTimeMillis() / 1000);
            pstmt.setString(4, clientVersion);
            pstmt.executeUpdate();
            log.debug("Created session: {} for player: {}", sessionId, nickname);
        } catch (SQLException e) {
            log.error("Failed to create session", e);
            throw new RuntimeException("Failed to create session", e);
        }
    }

    public Optional<Session> getSession(String sessionId) {
        String sql = "SELECT * FROM sessions WHERE sessionId = ?";

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setString(1, sessionId);
            ResultSet rs = pstmt.executeQuery();

            if (rs.next()) {
                return Optional.of(new Session(
                        rs.getString("sessionId"),
                        rs.getString("nickname"),
                        rs.getLong("startedAt"),
                        rs.getObject("finishedAt") != null ? rs.getLong("finishedAt") : null,
                        rs.getInt("score"),
                        rs.getString("clientVersion")
                ));
            }
            return Optional.empty();
        } catch (SQLException e) {
            log.error("Failed to get session: {}", sessionId, e);
            throw new RuntimeException("Failed to get session", e);
        }
    }

    public boolean sessionExists(String sessionId) {
        return getSession(sessionId).isPresent();
    }

    public void finishSession(String sessionId, int score, boolean validated) {
        long now = System.currentTimeMillis() / 1000;

        String updateSql = """
            UPDATE sessions 
            SET finishedAt = ?, score = ? 
            WHERE sessionId = ?
        """;

        try (PreparedStatement pstmt = connection.prepareStatement(updateSql)) {
            pstmt.setLong(1, now);
            pstmt.setInt(2, score);
            pstmt.setString(3, sessionId);
            pstmt.executeUpdate();
        } catch (SQLException e) {
            log.error("Failed to finish session: {}", sessionId, e);
            throw new RuntimeException("Failed to finish session", e);
        }

        Optional<Session> session = getSession(sessionId);
        if (session.isPresent()) {
            addScoreEntry(session.get().nickname(), score, now, validated);
        }
    }

    public void finishSession(String sessionId, int score) {
        finishSession(sessionId, score, true);
    }

    private void addScoreEntry(String nickname, int score, long timestamp, boolean validated) {
        String sql = """
            INSERT INTO scores (nickname, score, recorded_at, validated) 
            VALUES (?, ?, ?, ?)
        """;

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setString(1, nickname);
            pstmt.setInt(2, score);
            pstmt.setLong(3, timestamp);
            pstmt.setInt(4, validated ? 1 : 0);
            pstmt.executeUpdate();
            log.debug("Added score: {} for player: {} (validated: {})", score, nickname, validated);
        } catch (SQLException e) {
            log.error("Failed to add score entry", e);
            throw new RuntimeException("Failed to add score", e);
        }
    }

    public int getRank(int score) {
        String sql = "SELECT COUNT(*) + 1 as rank FROM scores WHERE score > ?";

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setInt(1, score);
            ResultSet rs = pstmt.executeQuery();
            if (rs.next()) {
                return rs.getInt("rank");
            }
            return 1;
        } catch (SQLException e) {
            log.error("Failed to get rank for score: {}", score, e);
            return 1;
        }
    }

    public int getBestScore(String nickname) {
        String sql = "SELECT MAX(score) as best FROM scores WHERE nickname = ?";

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setString(1, nickname);
            ResultSet rs = pstmt.executeQuery();
            if (rs.next()) {
                return rs.getInt("best"); // Returns 0 if NULL
            }
            return 0;
        } catch (SQLException e) {
            log.error("Failed to get best score for: {}", nickname, e);
            return 0;
        }
    }

    public List<LeaderboardItem> getLeaderboard(int limit) {
        String sql = """
            SELECT nickname, score, recorded_at, COALESCE(validated, 1) as validated
            FROM scores 
            ORDER BY score DESC 
            LIMIT ?
        """;

        List<LeaderboardItem> items = new ArrayList<>();

        try (PreparedStatement pstmt = connection.prepareStatement(sql)) {
            pstmt.setInt(1, limit);
            ResultSet rs = pstmt.executeQuery();

            while (rs.next()) {
                items.add(new LeaderboardItem(
                        rs.getString("nickname"),
                        rs.getInt("score"),
                        rs.getLong("recorded_at"),
                        rs.getInt("validated") == 1
                ));
            }
        } catch (SQLException e) {
            log.error("Failed to get leaderboard", e);
        }

        return items;
    }

    public int getTotalGames() {
        String sql = "SELECT COUNT(*) as total FROM scores";

        try (Statement stmt = connection.createStatement()) {
            ResultSet rs = stmt.executeQuery(sql);
            if (rs.next()) {
                return rs.getInt("total");
            }
            return 0;
        } catch (SQLException e) {
            log.error("Failed to get total games", e);
            return 0;
        }
    }

    public void close() {
        try {
            if (connection != null && !connection.isClosed()) {
                connection.close();
                log.info("Database connection closed");
            }
        } catch (SQLException e) {
            log.error("Failed to close database connection", e);
        }
    }
}