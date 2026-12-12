# Kompatibel dengan builder Docker klasik (Jenkins tidak memakai BuildKit).
FROM rust:1-bookworm AS build
WORKDIR /src
# 1) Dependensi dulu, supaya layer ini ter-cache selama Cargo.toml/lock tidak berubah
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs \
    && cargo build --release \
    && rm -rf src target/release/idrive target/release/deps/idrive-*
# 2) Kode aplikasi + aset (di-embed ke binary)
COPY src ./src
COPY static ./static
RUN touch src/main.rs && cargo build --release && cp target/release/idrive /idrive

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl ffmpeg libheif-examples && rm -rf /var/lib/apt/lists/*
COPY --from=build /idrive /usr/local/bin/idrive
ENV DATA_DIR=/data BIND=0.0.0.0:8080 RUST_LOG=info,sqlx=warn
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1
CMD ["idrive"]
