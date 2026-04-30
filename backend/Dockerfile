FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p audio-tmp

EXPOSE 3001

CMD ["node", "server.js"]
