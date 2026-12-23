# Build: docker build -t greeting .
# Run:   see README.md (the data folder must be mapped to a host path).

FROM golang:1.24-alpine AS build
WORKDIR /src
COPY src/go.mod ./
COPY src/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/greeting .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/greeting /greeting
# Every card, photo and the visitor counter are written here. Map it to a host folder.
ENV DATA_DIR=/data \
    ADDR=:8080 \
    TRUST_PROXY=1
VOLUME ["/data"]
EXPOSE 8080
USER 65532:65532
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD ["/greeting", "healthcheck"]
ENTRYPOINT ["/greeting"]
