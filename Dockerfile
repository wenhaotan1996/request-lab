# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
# Not /app: Next then mixes up app/page.tsx and app/app/page.tsx, and serves the workbench at / as well.
WORKDIR /srv/site
ENV NEXT_TELEMETRY_DISABLED=1

# Install dependencies once. Commit package-lock.json so `npm ci` gives reproducible builds.
FROM base AS deps
COPY package.json package-lock*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Optional: `docker build --target test .` runs type-check, lint and tests, and builds no app image.
FROM deps AS test
COPY . .
RUN npm run check

FROM deps AS builder
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /srv/site/public ./public
COPY --from=builder --chown=nextjs:nodejs /srv/site/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /srv/site/.next/static ./.next/static
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
