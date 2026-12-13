FROM node:24-alpine AS build
WORKDIR /game
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
FROM node:24-alpine
WORKDIR /game
ENV NODE_ENV=production
COPY --from=build /game/apps/web/dist apps/web/dist
COPY --from=build /game/apps/server apps/server
COPY --from=build /game/packages/shared packages/shared
COPY --from=build /game/node_modules node_modules
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s CMD node -e "fetch('http://localhost:'+ (process.env.PORT||3000) +'/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","apps/server/node_modules/tsx/dist/cli.mjs","apps/server/src/index.ts"]
