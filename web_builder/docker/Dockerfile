FROM python:3.12-slim-bookworm AS python_base

FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    ca-certificates \
    curl \
    bash \
    tree \
    libbz2-1.0 \
    libexpat1 \
    libffi8 \
    liblzma5 \
    libreadline8 \
    libsqlite3-0 \
    libssl3 \
    zlib1g \
    && rm -rf /var/lib/apt/lists/*

COPY --from=python_base /usr/local/bin/python* /usr/local/bin/
COPY --from=python_base /usr/local/bin/pip* /usr/local/bin/
COPY --from=python_base /usr/local/lib/python3.12 /usr/local/lib/python3.12
COPY --from=python_base /usr/local/lib/libpython3.12* /usr/local/lib/
COPY --from=python_base /usr/local/include/python3.12 /usr/local/include/python3.12
RUN ldconfig

RUN mkdir -p /workspace && chmod 1777 /workspace

COPY scripts/ /scripts/
RUN chmod +x /scripts/*.sh && ln -s /scripts/create_store_user.sh /usr/local/bin/create_store_user.sh

WORKDIR /workspace

CMD ["tail", "-f", "/dev/null"]
