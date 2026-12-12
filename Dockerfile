FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV TIKTOK_USERNAME=hammad_beta

EXPOSE 3000

CMD ["node", "server.ts"]
