const { getSpeechStream } = require('../services/voice/tts_service');
const { playAudio, getVoiceConnection } = require('../services/voice/voice_manager_old');
const { logError } = require('../services/logging/file_logger');

// AI Services
const { genAITextClient } = require('../services/Google/client');
const { getSystemPrompt } = require('../services/ai/system_prompt');
const { get_text_model, get_creator_id, get_max_completion_tokens, get_temperature } = require('../services/ai/engine');
const { stripBotMentions, convoKey } = require('../services/ai/prompt_builder');

// Config
const KEYWORDS = ["katbot", "storm", "podcast", "news", "casper", "story"];
const USER_COOLDOWN_MS = 30000;
const GLOBAL_COOLDOWN_MS = 2000;

// State
const userCooldowns = new Map();
let lastGlobalTrigger = 0;

const DEV_MODE = process.env.DEV_MODE === 'true';
const CREATOR_ID = get_creator_id();

/**
 * Implementation of the Hybrid Strategy logic.
 * @param {string} context 
 * @param {string} text 
 * @returns {Function} The engine function to use
 */
function chooseVoiceEngine(context, text) {
    // User prefers ElevenLabs for all contexts
    return getSpeechStream;
}

/**
 * Streams AI response and chooses voice engine via chooseVoiceEngine.
 */
async function speakAIResponse(guild, member, client, inputPrompt, context = 'casual') {
    try {
        if (!genAITextClient) throw new Error("Gemini client not initialized.");

        const isCreator = (member.id === CREATOR_ID);
        const sysPrompt = await getSystemPrompt(member.id, member, isCreator);
        const key = convoKey({ author: member.user, guild: guild });
        const convoHistory = client.history.get(key) || [];
        
        const historyForGemini = [];
        for (const msg of convoHistory) {
            let textPart = typeof msg.content === 'string' ? msg.content : msg.content.filter(c => c.type === 'text').map(c => c.text).join("\n");
            if (textPart) historyForGemini.push({ role: msg.role === 'assistant' ? 'model' : 'user', parts: [{ text: textPart }] });
        }

        const voiceInstruction = `\n\n[VOICE MODE: ${context.toUpperCase()}] 
        Maintain personality. Responses are streamed sentence-by-sentence. Avoid markdown.`;

        const chat = genAITextClient.chats.create({
            model: get_text_model(),
            config: {
                systemInstruction: sysPrompt + voiceInstruction,
                maxOutputTokens: get_max_completion_tokens(),
                temperature: get_temperature(),
            },
            history: historyForGemini,
        });

        const resultStream = await chat.sendMessageStream({ message: [{ text: inputPrompt || "Hello!" }] });
        if (!resultStream) {
            throw new Error("Gemini sendMessageStream returned undefined resultStream");
        }

        let fullReply = "";
        let currentSentence = "";

        // Process stream chunks
        for await (const chunk of resultStream) {
            const text = chunk.text;
            if (!text) continue;
            
            fullReply += text;
            currentSentence += text;

            if (/[.!?\n]/.test(currentSentence) && currentSentence.trim().length > 15) {
                const sentenceToSpeak = currentSentence.replace(/[*_`#]/g, '').trim();
                currentSentence = ""; 

                if (sentenceToSpeak) {
                    // APPLY HYBRID LOGIC
                    const engine = chooseVoiceEngine(context, sentenceToSpeak);
                    
                    engine(sentenceToSpeak).then(stream => {
                        playAudio(guild.id, stream);
                    }).catch(e => logError(e, "Voice Engine Error"));
                }
            }
        }

        if (currentSentence.trim()) {
            const finalPart = currentSentence.replace(/[*_`#]/g, '').trim();
            const engine = chooseVoiceEngine(context, finalPart);
            const stream = await engine(finalPart);
            playAudio(guild.id, stream);
        }

        convoHistory.push({ role: "user", content: inputPrompt || "Hello!" });
        convoHistory.push({ role: "assistant", content: fullReply });
        if (convoHistory.length > 30) convoHistory.splice(0, convoHistory.length - 30);
        client.history.set(key, convoHistory);

        return fullReply;

    } catch (error) {
        logError(error, "speakAIResponse Hybrid Error");
        throw error;
    }
}

async function handleVoiceInteraction(message, client) {
    if (message.author.bot || !message.guild) return false;
    const connection = getVoiceConnection(message.guild.id);
    if (!connection) return false;

    const content = message.content.toLowerCase();
    
    // Context Mapping
    let context = 'live_reply'; // Default to fast reply
    if (content.includes('podcast')) context = 'segment_hosting';
    else if (content.includes('story')) context = 'segment_hosting';
    else if (content.includes('news')) context = 'segment_hosting';

    const isTriggered = message.mentions.has(client.user.id) || KEYWORDS.some(kw => content.includes(kw));
    if (!isTriggered) return false;

    if (DEV_MODE && message.author.id !== CREATOR_ID) return false;

    const now = Date.now();
    if (now - lastGlobalTrigger < GLOBAL_COOLDOWN_MS) return false;
    if (userCooldowns.has(message.author.id) && now < userCooldowns.get(message.author.id)) return false;

    lastGlobalTrigger = now;
    userCooldowns.set(message.author.id, now + USER_COOLDOWN_MS);

    try {
        const contentText = stripBotMentions(message.content, client.user.id);
        const responseText = await speakAIResponse(message.guild, message.member, client, contentText, context);
        
        if (responseText) {
            await message.reply({ content: `🗣️ [${context}] ${responseText}`, allowedMentions: { repliedUser: false } });
            return true;
        }
    } catch (error) {
        return false;
    }
}

module.exports = { handleVoiceInteraction, speakAIResponse };