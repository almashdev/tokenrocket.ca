# The image of one Almash app (spec 1.4, D1, 8.2 step 1). Each repository's infra/Dockerfile starts from a copy.
# Built on GitHub's runner from the check job's `next build` (output: 'standalone'); nothing is built here but the
# final layer, and nothing is ever built on the server.
#
#   docker build -f infra/Dockerfile -t almash/<slug>-web:<commit> --build-arg VERSION=<commit> .
#
# The app answers GET /healthz (container health) and GET /api/health ({ok, biz, version, schema, db_schema}).
FROM node:22-bookworm-slim AS final
ARG VERSION=dev
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1 APP_VERSION=${VERSION} APP_ENV=production
WORKDIR /app
# the standalone server with its static files and public/ already beside it (scripts/prepare-standalone.sh in CI)
COPY --chown=node:node .next/standalone ./
RUN install -d -o node -g node /data/copies
USER node
EXPOSE 3000
CMD ["node", "server.js"]
