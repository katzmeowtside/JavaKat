const OpenAI = require('openai');

const getOpenAIClient = () => {
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    if (!OPENAI_API_KEY) {
        return null;
    }
    return new OpenAI({ apiKey: OPENAI_API_KEY });
};

const openaiClient = getOpenAIClient();

const getKatbotImageEditModel = () => {
    return process.env.KATBOT_IMAGE_MODEL || "gpt-image-1";
};

module.exports = {
    openaiClient,
    getKatbotImageEditModel,
};
