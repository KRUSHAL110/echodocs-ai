FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Create required directories
RUN mkdir -p server/uploads server/audio

# Expose port
# Cloud Run uses PORT env variable
EXPOSE 8080

CMD ["node", "server.js"]
