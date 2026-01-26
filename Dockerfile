# Use an official Node.js runtime as a parent image
FROM node:18-slim AS base

# Set the working directory in the container
WORKDIR /usr/src/app

# Copy package.json and package-lock.json (if available)
COPY package*.json ./

# Install app dependencies
RUN npm install --omit=dev

# Copy app source
COPY . .

# Command to run the application
CMD [ "npm", "start" ]
