const { GoogleGenAI } = require("@google/genai");
const { logError, logInfo } = require('../services/logging/file_logger');

async function listModels() {
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
        logError("No API key found.", "List Models");
        return;
    }
    const client = new GoogleGenAI({ apiKey: apiKey });
    try {
        const response = await client.models.list();
        // The new SDK likely returns an async iterable or a list in a property
        logInfo("Models found:", "List Models");
        for await (const model of response) {
             logInfo(`- ${model.name} (${model.displayName})`, "List Models");
             if (model.supportedGenerationMethods) {
                 logInfo(`  Methods: ${model.supportedGenerationMethods.join(', ')}`, "List Models");
             }
        }
    } catch (e) {
        logError(e, "Error listing models");
    }
}

listModels();
