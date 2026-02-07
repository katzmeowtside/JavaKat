const { GoogleGenAI } = require("@google/genai");

// Initialize the Google GenAI client
const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// For backward compatibility with the rest of the app
const genAITextClient = genAI;
const genAIImageClient = genAI;

module.exports = {
    genAI,
    genAITextClient,
    genAIImageClient
};
