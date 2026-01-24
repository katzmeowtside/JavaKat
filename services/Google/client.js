const { GoogleGenAI } = require("@google/genai");

// --- Configuration ---
// Paid Key: Used for Image Generation (Imagen 4.0)
const getPaidClient = () => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey: apiKey });
};

// Main Key: Used for Text Generation (Gemini 2.5 Flash)
const getMainClient = () => {
    // Falls back to paid key if free key isn't set, to prevent breakage
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY_FREE;
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey: apiKey });
};

// --- Clients ---
const genAIImageClient = getPaidClient();
const genAITextClient = getMainClient();

/*
// --- Rate Limiter for Free Tier (Commented out - Using GC Credits) ---
// Simple Token Bucket / Counter
const RATE_LIMIT = {
    RPM: 5,             // Requests per minute (Free Tier limit)
    WINDOW_MS: 60000,   // 1 minute
    requests: [],
};

const getRemainingWaitTime = () => {
    const now = Date.now();
    RATE_LIMIT.requests = RATE_LIMIT.requests.filter(time => now - time < RATE_LIMIT.WINDOW_MS);
    
    if (RATE_LIMIT.requests.length === 0) return 0;
    
    const oldest = RATE_LIMIT.requests[0];
    return Math.max(0, Math.ceil((RATE_LIMIT.WINDOW_MS - (now - oldest)) / 1000));
};

const checkRateLimit = () => {
    const now = Date.now();
    const waitTime = getRemainingWaitTime();
    
    if (RATE_LIMIT.requests.length >= RATE_LIMIT.RPM) {
        return { allowed: false, waitTime };
    }
    
    RATE_LIMIT.requests.push(now);
    return { allowed: true };
};
*/

module.exports = {
    genAIImageClient,
    genAITextClient,
    // checkRateLimit,
    // getRemainingWaitTime
};