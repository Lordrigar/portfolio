FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.mjs server.ts tsconfig.server.json ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM node:24-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/build/server ./build/server
COPY src/games/karczmageddon/shared ./src/games/karczmageddon/shared
COPY --from=build /app/dist ./dist

COPY scripts/report-karczmageddon.mjs ./scripts/report-karczmageddon.mjs
RUN mkdir -p /app/logs/karczmageddon && chown -R node:node /app/logs

USER node
EXPOSE 3000
CMD ["node", "build/server/server.js"]
