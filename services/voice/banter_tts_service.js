const { createClient } = require("@deepgram/sdk");
const { logError } = require("../logging/file_logger");

const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

/**
 * Gets an ultra-fast audio stream from Deepgram Aura for banter.
 */
async function getBanterStream(text) {
    try {
        const response = await deepgram.speak.request(
            { text },
            {
                model: "aura-asteria-en", // "Asteria" is a fast, expressive female voice
                encoding: "linear16",
                container: "none",
                sample_rate: 48000,
            }
        );

        const stream = await response.getStream();
        if (!stream) throw new Error("Failed to get Deepgram TTS stream");
        
        return stream;
    } catch (error) {
        logError(error, "Deepgram Banter TTS Error");
        throw error;
    }
}

module.exports = { getBanterStream };
