FROM maven:3.9-eclipse-temurin-17-alpine AS builder

WORKDIR /build

COPY popit/pom.xml ./server/
RUN cd popit && mvn dependency:go-offline -B

COPY popit/src ./popit/src
RUN cd popit && mvn clean package -DskipTests -B



FROM eclipse-temurin:17-jre-alpine

LABEL maintainer="pop-it"
LABEL description="Pop It Game Server"

RUN addgroup -g 1001 -S appgroup && \
    adduser -u 1001 -S appuser -G appgroup

WORKDIR /app

COPY --from=builder /build/popit/target/bubble-server-1.0.0.jar ./server.jar

COPY popit-frontend/ ./client/

RUN mkdir -p /app/logs /app/data && \
    chown -R appuser:appgroup /app

USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

ENTRYPOINT ["java", "-jar", "server.jar", "popit-frontend"]