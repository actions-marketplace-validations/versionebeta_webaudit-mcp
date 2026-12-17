FROM node:24-bookworm-slim
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
WORKDIR /app
COPY . .
RUN npm install --global pnpm@11.25.0 \
 && pnpm install --frozen-lockfile \
 && pnpm --filter @webaudit-mcp/core exec playwright install --with-deps chromium \
 && pnpm build \
 && chmod -R a+rX /ms-playwright /app \
 && mkdir -p /home/node/.webaudit && chown -R node:node /home/node/.webaudit
USER node
ENV WEBAUDIT_STORE=/home/node/.webaudit
ENTRYPOINT ["node","packages/cli/dist/index.js"]
