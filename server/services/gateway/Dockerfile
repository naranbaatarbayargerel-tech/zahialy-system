FROM node:22-alpine

WORKDIR /usr/src/app

# The gateway can also run the other services itself (RUN_ALL_SERVICES=true),
# so the image holds all of them, laid out as in the repository. Gateway and
# notification use Express 4 and keep their own node_modules.
COPY package*.json ./
COPY services/gateway/package*.json ./services/gateway/
COPY services/notification-service/package*.json ./services/notification-service/

RUN --mount=type=secret,id=npm_ca,target=/tmp/npm-ca.pem \
    if [ -s /tmp/npm-ca.pem ]; then export NODE_EXTRA_CA_CERTS=/tmp/npm-ca.pem; fi; \
    npm ci && npm install --prefix services/gateway && npm install --prefix services/notification-service

COPY prisma ./prisma
COPY prisma.config.ts ./prisma.config.ts

RUN --mount=type=secret,id=npm_ca,target=/tmp/npm-ca.pem \
    if [ -s /tmp/npm-ca.pem ]; then export NODE_EXTRA_CA_CERTS=/tmp/npm-ca.pem; fi; npx prisma generate --schema=./prisma/schema.prisma

COPY services ./services

EXPOSE 3000

CMD ["node", "services/gateway/src/server.js"]
