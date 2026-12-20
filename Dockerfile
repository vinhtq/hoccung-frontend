# The Học cùng web app (Next.js, standalone server).
#
#   docker build --build-arg HOCCUNG_API_URL=http://api:8000 -t hoccung-app .
#   docker run -p 3000:3000 hoccung-app
#
# HOCCUNG_API_URL is where /api/v1/* is proxied. Next.js writes rewrites into the build, so it is a
# build argument, not a runtime variable. Optional basic auth before launch: SITE_AUTH_USER and
# SITE_AUTH_PASSWORD at runtime (see src/middleware.ts).

FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG HOCCUNG_API_URL=http://api:8000
ENV HOCCUNG_API_URL=$HOCCUNG_API_URL
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
