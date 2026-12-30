FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    git \
    nginx \
    procps \
    unzip \
    && rm -rf /var/lib/apt/lists/*

ENV NEXT_TELEMETRY_DISABLED=1
# How long the hidden dev logo stays hidden: one year instead of one day.
ENV __NEXT_DEV_INDICATOR_COOLDOWN_MS=31536000000

COPY nginx/main.conf /etc/nginx/nginx.conf
COPY nginx/preview-bridge.js /etc/nginx/preview-bridge.js
COPY scripts/ /scripts/
RUN chmod +x /scripts/*.sh && mkdir -p /previews

WORKDIR /previews

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
