FROM node:22-slim AS base
WORKDIR /usr/src/app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY nest-cli.json tsconfig*.json ./
COPY src ./src
RUN npm run build
RUN npm prune --omit=dev

FROM base
ENV NODE_ENV=production
COPY --from=build --chown=node:node /usr/src/app/node_modules ./node_modules
COPY --from=build --chown=node:node /usr/src/app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node prisma ./prisma
USER node
EXPOSE 3000

# Les migrations passent avant le démarrage. Un échec bloque la mise en ligne.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main"]
