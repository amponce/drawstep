FROM node:24-alpine
WORKDIR /app
COPY src/duel.js src/decks.js ./src/
COPY server/ ./server/
CMD ["node", "server/http.cjs"]
