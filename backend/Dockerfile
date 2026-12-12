FROM node:20-alpine

WORKDIR /app

# Build tools for native modules (argon2)
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

RUN mkdir -p /app/uploads

EXPOSE 5000

CMD ["node", "src/server.js"]
