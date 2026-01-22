const { GoogleGenAI } = require("@google/genai");

const getGoogleGenAIClient = () => {
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return null;
    }
    // Note: If using Vertex AI, you might need extra config, 
    // but GoogleGenAI(apiKey) is standard for AI Studio.
    return new GoogleGenAI({ apiKey: apiKey });
};

const genAIClient = getGoogleGenAIClient();

module.exports = {
    genAIClient,
};