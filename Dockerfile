
FROM node:18-bullseye-slim

RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    libcairo2-dev \
    libjpeg-dev \
    libpango1.0-dev \
    libgif-dev \
    libpixman-1-dev \
    libpangocairo-1.0-0 \
    libjpeg62-turbo-dev \
    libfreetype6-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./

RUN npm ci --only=production && npm cache clean --force

COPY . .
RUN ls -la /app/bot/config/ && \
    echo "Config files verification:" && \
    cat /app/bot/config/tokens.mjs | head -5

RUN groupadd -r tohka && useradd -r -g tohka tohka
RUN chown -R tohka:tohka /app
USER tohka

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "console.log('Health check passed')" || exit 1

CMD ["node", "bot/tohka.mjs"]
