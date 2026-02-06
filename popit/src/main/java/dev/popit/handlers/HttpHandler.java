package dev.popit.handlers;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import dev.popit.db.Database;
import dev.popit.models.*;
import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import io.netty.channel.ChannelFutureListener;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.SimpleChannelInboundHandler;
import io.netty.handler.codec.http.*;
import io.netty.util.CharsetUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

import static io.netty.handler.codec.http.HttpResponseStatus.*;
import static io.netty.handler.codec.http.HttpVersion.HTTP_1_1;


public class HttpHandler extends SimpleChannelInboundHandler<FullHttpRequest> {
    private static final Logger log = LoggerFactory.getLogger(HttpHandler.class);
    private static final Gson gson = new GsonBuilder().create();
    private static final int MAX_EVENTS_PER_REQUEST = 500;

    private final Database db;
    private final Path clientPath;
    private final Path logsPath;
    private final AntiCheatValidator antiCheat = new AntiCheatValidator();

    private final Map<String, List<GameEvent>> sessionEvents = new ConcurrentHashMap<>();


    private static final ConfigResponse GAME_CONFIG = new ConfigResponse(
            1.8,
            0.15,
            0.10,
            3,
            Map.of(
                    "doublePoints", 10,
                    "slowTime", 5,
                    "shield", 0,
                    "heal", 0,
                    "bomb", 0
            ),
            Map.of(
                    "normal", 1,
                    "bombAll", 1
            )
    );


    public HttpHandler(Database db, Path clientPath, Path logsPath) {
        this.db = db;
        this.clientPath = clientPath;
        this.logsPath = logsPath;
    }


    @Override
    protected void channelRead0(ChannelHandlerContext ctx, FullHttpRequest request) {
        long startTime = System.currentTimeMillis();
        String uri = request.uri();
        HttpMethod method = request.method();

        String path = uri.contains("?") ? uri.substring(0, uri.indexOf("?")) : uri;
        String query = uri.contains("?") ? uri.substring(uri.indexOf("?") + 1) : "";

        FullHttpResponse response;

        try {
            if (method == HttpMethod.OPTIONS) {
                response = createCorsResponse();
            } else {
                response = routeRequest(method, path, query, request);
            }
        } catch (Exception e) {
            log.error("Error handling request: {} {}", method, uri, e);
            response = jsonResponse(INTERNAL_SERVER_ERROR, new ErrorResponse("Internal server error"));
        }

        addCorsHeaders(response);

        long elapsed = System.currentTimeMillis() - startTime;
        log.info("{} {} {} {}ms", method, uri, response.status().code(), elapsed);

        ctx.writeAndFlush(response).addListener(ChannelFutureListener.CLOSE);
    }


    private FullHttpResponse routeRequest(HttpMethod method, String path, String query, FullHttpRequest request) {
        switch (path) {
            case "/health" -> { return handleHealth(); }
            case "/session" -> { return method == HttpMethod.POST ? handleSession(request) : methodNotAllowed(); }
            case "/config" -> { return method == HttpMethod.GET ? handleConfig() : methodNotAllowed(); }
            case "/events" -> { return method == HttpMethod.POST ? handleEvents(request) : methodNotAllowed(); }
            case "/score" -> { return method == HttpMethod.POST ? handleScore(request) : methodNotAllowed(); }
            case "/leaderboard" -> { return method == HttpMethod.GET ? handleLeaderboard(query) : methodNotAllowed(); }
        }

        if (method == HttpMethod.GET) {
            if (path.equals("/") || path.equals("/index.html")) {
                return serveStaticFile("index.html", "text/html");
            }

            if (path.endsWith(".js")) {
                String filePath = path.substring(1); // Remove leading /
                return serveStaticFile(filePath, "application/javascript");
            }

            if (path.endsWith(".css")) {
                String filePath = path.substring(1);
                return serveStaticFile(filePath, "text/css");
            }

            if (path.matches(".*\\.(png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf)$")) {
                String filePath = path.substring(1);
                String contentType = guessContentType(path);
                return serveStaticFile(filePath, contentType);
            }
        }

        return notFound();
    }


    private String guessContentType(String path) {
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".gif")) return "image/gif";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".ico")) return "image/x-icon";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }


    private FullHttpResponse handleHealth() {
        return jsonResponse(OK, new HealthResponse("ok", System.currentTimeMillis()));
    }


    private FullHttpResponse handleSession(FullHttpRequest request) {
        SessionRequest req = parseBody(request, SessionRequest.class);

        if (req == null || req.nickname() == null || req.nickname().isBlank()) {
            return jsonResponse(BAD_REQUEST, new ErrorResponse("nickname is required"));
        }

        String nickname = req.nickname().trim();
        if (nickname.length() > 50) {
            nickname = nickname.substring(0, 50);
        }

        String sessionId = UUID.randomUUID().toString();
        db.createSession(sessionId, nickname, req.clientVersion());

        return jsonResponse(OK, new SessionResponse(sessionId, System.currentTimeMillis() / 1000));
    }


    private FullHttpResponse handleConfig() {
        return jsonResponse(OK, GAME_CONFIG);
    }


    private FullHttpResponse handleEvents(FullHttpRequest request) {
        EventsRequest req = parseBody(request, EventsRequest.class);

        if (req == null || req.sessionId() == null) {
            return jsonResponse(BAD_REQUEST, new ErrorResponse("sessionId is required"));
        }

        if (!db.sessionExists(req.sessionId())) {
            return jsonResponse(NOT_FOUND, new ErrorResponse("Session not found"));
        }

        if (req.events() != null && req.events().size() > MAX_EVENTS_PER_REQUEST) {
            return jsonResponse(BAD_REQUEST,
                    new ErrorResponse("Too many events (max " + MAX_EVENTS_PER_REQUEST + ")"));
        }

        if (req.events() != null && !req.events().isEmpty()) {
            sessionEvents.computeIfAbsent(req.sessionId(), k -> new ArrayList<>())
                    .addAll(req.events());
            writeEventsToLog(req.sessionId(), req.events());
        }

        return jsonResponse(OK, new EventsResponse(true));
    }


    private FullHttpResponse handleScore(FullHttpRequest request) {
        ScoreRequest req = parseBody(request, ScoreRequest.class);

        if (req == null || req.sessionId() == null) {
            return jsonResponse(BAD_REQUEST, new ErrorResponse("sessionId is required"));
        }

        var session = db.getSession(req.sessionId());
        if (session.isEmpty()) {
            return jsonResponse(NOT_FOUND, new ErrorResponse("Session not found"));
        }

        int score = Math.max(0, req.score());
        int gameTime = req.gameTime() != null ? req.gameTime() : 60;

        List<GameEvent> events = sessionEvents.remove(req.sessionId());
        AntiCheatValidator.ValidationResult validation = antiCheat.validate(score, gameTime, events);

        boolean validated = validation.valid();
        if (!validated) {
            log.warn("Score {} from {} failed validation: {}",
                    score, session.get().nickname(), validation.violations());
        }

        db.finishSession(req.sessionId(), score, validated);

        int rank = db.getRank(score);
        int best = db.getBestScore(session.get().nickname());

        return jsonResponse(OK, Map.of(
                "rank", rank,
                "best", best,
                "validated", validated,
                "maxPossible", validation.maxPossibleScore()
        ));
    }


    private FullHttpResponse handleLeaderboard(String query) {
        int limit = 10;

        if (query != null && !query.isEmpty()) {
            for (String param : query.split("&")) {
                if (param.startsWith("limit=")) {
                    try {
                        limit = Integer.parseInt(param.substring(6));
                        limit = Math.max(1, Math.min(100, limit));
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
        }

        var items = db.getLeaderboard(limit);
        return jsonResponse(OK, new LeaderboardResponse(items));
    }


    private FullHttpResponse serveStaticFile(String filename, String contentType) {
        try {
            Path normalizedClient = clientPath.toAbsolutePath().normalize();
            Path filePath = normalizedClient.resolve(filename).normalize();

            if (!filePath.startsWith(normalizedClient)) {
                log.warn("Path traversal attempt: {}", filename);
                return notFound();
            }

            if (Files.exists(filePath) && Files.isRegularFile(filePath)) {
                byte[] content = Files.readAllBytes(filePath);
                ByteBuf buffer = Unpooled.wrappedBuffer(content);

                FullHttpResponse response = new DefaultFullHttpResponse(HTTP_1_1, OK, buffer);
                response.headers().set(HttpHeaderNames.CONTENT_TYPE, contentType + "; charset=UTF-8");
                response.headers().set(HttpHeaderNames.CONTENT_LENGTH, content.length);
                response.headers().set(HttpHeaderNames.CACHE_CONTROL, "no-cache");
                addCorsHeaders(response);
                return response;
            }
            log.debug("Static file not found: {}", filePath);
            return notFound();
        } catch (IOException e) {
            log.error("Failed to serve static file: {}", filename, e);
            return jsonResponse(INTERNAL_SERVER_ERROR, new ErrorResponse("Failed to read file"));
        }
    }


    private void writeEventsToLog(String sessionId, List<GameEvent> events) {
        try {
            Files.createDirectories(logsPath);

            String filename = "events-" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE) + ".ndjson";
            Path logFile = logsPath.resolve(filename);

            try (BufferedWriter writer = Files.newBufferedWriter(logFile,
                    StandardOpenOption.CREATE, StandardOpenOption.APPEND)) {
                for (GameEvent event : events) {
                    String line = gson.toJson(Map.of(
                            "sessionId", sessionId,
                            "event", event,
                            "serverTime", System.currentTimeMillis()
                    ));
                    writer.write(line);
                    writer.newLine();
                }
            }
        } catch (IOException e) {
            log.warn("Failed to write events to log file", e);
        }
    }


    private <T> T parseBody(FullHttpRequest request, Class<T> clazz) {
        try {
            String json = request.content().toString(CharsetUtil.UTF_8);
            return gson.fromJson(json, clazz);
        } catch (Exception e) {
            log.warn("Failed to parse request body: {}", e.getMessage());
            return null;
        }
    }

    private FullHttpResponse jsonResponse(HttpResponseStatus status, Object data) {
        String json = gson.toJson(data);
        ByteBuf buffer = Unpooled.copiedBuffer(json, CharsetUtil.UTF_8);

        FullHttpResponse response = new DefaultFullHttpResponse(HTTP_1_1, status, buffer);
        response.headers().set(HttpHeaderNames.CONTENT_TYPE, "application/json; charset=UTF-8");
        response.headers().set(HttpHeaderNames.CONTENT_LENGTH, buffer.readableBytes());
        return response;
    }

    private FullHttpResponse createCorsResponse() {
        FullHttpResponse response = new DefaultFullHttpResponse(HTTP_1_1, OK);
        response.headers().set(HttpHeaderNames.CONTENT_LENGTH, 0);
        return response;
    }

    private void addCorsHeaders(FullHttpResponse response) {
        response.headers().set(HttpHeaderNames.ACCESS_CONTROL_ALLOW_ORIGIN, "*");
        response.headers().set(HttpHeaderNames.ACCESS_CONTROL_ALLOW_METHODS, "GET, POST, OPTIONS");
        response.headers().set(HttpHeaderNames.ACCESS_CONTROL_ALLOW_HEADERS, "Content-Type");
    }

    private FullHttpResponse notFound() {
        return jsonResponse(NOT_FOUND, new ErrorResponse("Not found"));
    }

    private FullHttpResponse methodNotAllowed() {
        return jsonResponse(METHOD_NOT_ALLOWED, new ErrorResponse("Method not allowed"));
    }

    @Override
    public void exceptionCaught(ChannelHandlerContext ctx, Throwable cause) {
        log.error("Channel exception caught", cause);
        ctx.close();
    }
}