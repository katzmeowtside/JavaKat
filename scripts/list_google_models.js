const { GoogleGenAI } = require("@google/genai");

async function listModels() {
    const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("No API key found.");
        return;
    }
    const client = new GoogleGenAI({ apiKey: apiKey });
    try {
        const response = await client.models.list();
        // The new SDK likely returns an async iterable or a list in a property
        console.log("Models found:");
        for await (const model of response) {
             console.log(`- ${model.name} (${model.displayName})`);
             if (model.supportedGenerationMethods) {
                 console.log(`  Methods: ${model.supportedGenerationMethods.join(', ')}`);
             }
        }
    } catch (e) {
        console.error("Error listing models:", e);
    }
}

listModels();
