
# ==========================================
# STAGE 1: BUILDER
# ==========================================

FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./

COPY prisma ./prisma
COPY prisma7.config.ts ./

# Install all dependencies
RUN npm ci

# Copy application source
COPY . .

# Generate Prisma Client and remove dev dependencies
RUN npx prisma generate && npm prune --omit=dev --ignore-scripts


# ==========================================
# STAGE 2: PRODUCTION
# ==========================================

FROM node:24-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Copy the cleaned application from builder
COPY --from=builder /app/ ./

EXPOSE 5050

CMD ["npm", "start"]
