package dev.popit;

import dev.popit.db.Database;
import dev.popit.handlers.HttpHandler;
import io.netty.bootstrap.ServerBootstrap;
import io.netty.channel.*;
import io.netty.channel.nio.NioEventLoopGroup;
import io.netty.channel.socket.SocketChannel;
import io.netty.channel.socket.nio.NioServerSocketChannel;
import io.netty.handler.codec.http.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.file.Path;
import java.nio.file.Paths;

public class PopitServer {
    private static final Logger log = LoggerFactory.getLogger(PopitServer.class);

    private static final int DEFAULT_PORT = 8080;
    private static final String DEFAULT_CLIENT_DIR = "../popit-frontend";
    private static final String LOGS_DIR = "logs";

    private final int port;
    private final Path clientPath;
    private final Path logsPath;
    private final Database db;

    public PopitServer(int port, Path clientPath) {
        this.port = port;
        this.clientPath = clientPath.toAbsolutePath();
        this.logsPath = Paths.get(LOGS_DIR).toAbsolutePath();
        this.db = new Database();
    }

    public void start() throws InterruptedException {
        EventLoopGroup bossGroup = new NioEventLoopGroup(1);
        EventLoopGroup workerGroup = new NioEventLoopGroup();

        try {
            ServerBootstrap bootstrap = new ServerBootstrap();
            bootstrap.group(bossGroup, workerGroup)
                    .channel(NioServerSocketChannel.class)
                    .childHandler(new ChannelInitializer<SocketChannel>() {
                        @Override
                        protected void initChannel(SocketChannel ch) {
                            ChannelPipeline pipeline = ch.pipeline();

                            pipeline.addLast("codec", new HttpServerCodec());

                            pipeline.addLast("aggregator", new HttpObjectAggregator(1048576)); // 1MB max

                            pipeline.addLast("handler", new HttpHandler(db, clientPath, logsPath));
                        }
                    })
                    .option(ChannelOption.SO_BACKLOG, 128)
                    .childOption(ChannelOption.SO_KEEPALIVE, true);

            ChannelFuture future = bootstrap.bind(port).sync();

            printBanner();

            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                log.info("Shutting down server...");
                db.close();
                bossGroup.shutdownGracefully();
                workerGroup.shutdownGracefully();
            }));

            future.channel().closeFuture().sync();

        } finally {
            workerGroup.shutdownGracefully();
            bossGroup.shutdownGracefully();
            db.close();
        }
    }

    private void printBanner() {
        String banner = """
            Server started on port: %-6d
            Client files: %-40s
            Open http://localhost:%-5d to play
            """;

        String clientPathStr = clientPath.toString();
        if (clientPathStr.length() > 40) {
            clientPathStr = "..." + clientPathStr.substring(clientPathStr.length() - 37);
        }

        System.out.printf(banner, port, clientPathStr, port);
        log.info("PopIt Server is ready to accept connections");
    }

    public static void main(String[] args) {
        int port = DEFAULT_PORT;
        String clientDir = DEFAULT_CLIENT_DIR;

        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "-p", "--port" -> {
                    if (i + 1 < args.length) {
                        try {
                            port = Integer.parseInt(args[++i]);
                        } catch (NumberFormatException e) {
                            log.error("Invalid port number: {}", args[i]);
                            System.exit(1);
                        }
                    }
                }
                case "-c", "--client" -> {
                    if (i + 1 < args.length) {
                        clientDir = args[++i];
                    }
                }
                default -> {
                    if (!args[i].startsWith("-")) {
                        clientDir = args[i];
                    }
                }
            }
        }

        Path clientPath = Paths.get(clientDir);
        log.info("Starting server with client path: {}", clientPath.toAbsolutePath());

        try {
            new PopitServer(port, clientPath).start();
        } catch (InterruptedException e) {
            log.error("Server interrupted", e);
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.error("Failed to start server", e);
            System.exit(1);
        }
    }
}