const axios = require('axios');
const { logError } = require('../logging/file_logger');

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = process.env.VOICE_ID || 'JvKgcOFQFRzUoQoE1koZ';

/**
 * Gets a real-time audio stream from ElevenLabs for the given text.
 */
async function getSpeechStream(text) {
    if (!ELEVENLABS_API_KEY) throw new Error("ElevenLabs API Key is missing.");

    try {
        const response = await axios({
            method: 'post',
            url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/stream`,
            data: {
                text: text,
                model_id: 'eleven_monolingual_v1',
                voice_settings: { 
                    stability: 0.3, 
                    similarity_boost: 0.5,
                    style: 0.0,
                    use_speaker_boost: true
                },
            },
            headers: {
                'Accept': 'audio/mpeg',
                'xi-api-key': ELEVENLABS_API_KEY,
                'Content-Type': 'application/json',
            },
            responseType: 'stream',
        });

        return response.data;
    } catch (error) {
        logError(error, `ElevenLabs Streaming Error`);
        throw error;
    }
}

module.exports = { getSpeechStream };