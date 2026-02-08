const transcriptBuffer = require('../services/voice/transcript_buffer');
const { getSpeechStream } = require('../services/voice/tts_service');
const { playAudio } = require('../services/voice/voice_manager_old');
const { getSystemPrompt } = require('../services/ai/system_prompt');
const { genAITextClient } = require('../services/Google/client');
const { get_text_model, get_max_completion_tokens, get_temperature } = require('../services/ai/engine');
const { logInfo, logError } = require('../services/logging/file_logger');

// Cooldown Management
const triggerCooldowns = new Map(); // guildId -> timestamp
const COOLDOWN_MS = 10000;

/**
 * Main handler for triggered voice responses.
 */
async function handleVoiceTrigger(guild, member, client, manualPrompt = null) {
    const guildId = guild.id;
    const now = Date.now();

    // 1. Cooldown Check
    if (triggerCooldowns.has(guildId) && now < triggerCooldowns.get(guildId)) {
        logInfo(`Trigger ignored due to cooldown in ${guild.name}`, "VoiceTrigger");
        return;
    }
    triggerCooldowns.set(guildId, now + COOLDOWN_MS);

    try {
        logInfo(`Generating triggered response for ${guild.name}`, "VoiceTrigger");

        // 2. Get Context
        const history = transcriptBuffer.getFormattedHistory(guildId);
        const systemPrompt = await getSystemPrompt(member.id, member, false);
        
        const voiceInstruction = `
[VOICE INTERACTION MODE]
You are listening to a live conversation in a Discord Voice Channel.
Below is the recent transcript of speakers.
Respond naturally to the most recent comments or the general flow of the conversation.
Maintain your personality as KatBot.
IMPORTANT: Do not use markdown (bold, italics, etc.) as your response will be read aloud.
Keep your response concise (1-3 sentences) unless asked for more.

RECENT TRANSCRIPT:
${history}
`;

        // 3. Call Gemini
        const model = get_text_model();
        const chat = genAITextClient.chats.create({
            model: model,
            config: {
                systemInstruction: systemPrompt + voiceInstruction,
                maxOutputTokens: 200, // Keep voice responses short
                temperature: get_temperature(),
            }
        });

        const promptText = manualPrompt || "Please respond to the conversation.";
        const result = await chat.sendMessage({ message: [{ text: promptText }] });
        const replyText = result.text;

        if (replyText) {
            logInfo(`AI Reply: ${replyText}`, "VoiceTrigger");

            // 4. TTS and Playback
            const stream = await getSpeechStream(replyText.replace(/[*_`#]/g, '').trim());
            await playAudio(guildId, stream);
            
            // Optional: Add bot's own reply back into the buffer for future context
            transcriptBuffer.addEntry(guildId, "KatBot", replyText);
        }

    } catch (error) {
        logError(error, "Voice Trigger Handler Error");
    }
}

module.exports = { handleVoiceTrigger };
