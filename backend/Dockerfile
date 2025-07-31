# Dockerfile for Shajrah Match Backend

# Use an official Node.js runtime as a parent image
FROM node:18-alpine

# Set the working directory in the container
WORKDIR /usr/src/app/backend

# Copy package.json and package-lock.json to leverage Docker cache
COPY backend/package*.json ./

# Install app dependencies
RUN npm install

# Copy the rest of the backend source code
COPY backend/ .

# Copy prisma schema
COPY backend/prisma ./prisma/

# Generate Prisma client
RUN npx prisma generate

# Build the TypeScript code
RUN npm run build

# Expose the port the app runs on
EXPOSE 3001

# Define the command to run the app
CMD ["npm", "start"]

