FROM node:22
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY prisma ./prisma
RUN node node_modules/prisma/build/index.js generate
COPY tsconfig.json ./
COPY src ./src
RUN chmod -R a+rX /app
