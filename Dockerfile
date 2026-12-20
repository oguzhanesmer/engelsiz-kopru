# The server uses only Node.js itself; the browser files in public/ are already built.
FROM node:24-alpine
WORKDIR /app
COPY package.json common.js ./
COPY server ./server
COPY public ./public
ENV NODE_ENV=production HOST=0.0.0.0
CMD ["node", "server/index.mjs"]
