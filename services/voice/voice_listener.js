const { EndBehaviorType } = require('@discordjs/voice');
const prism = require('prism-media');
const { createDeepgramStream } = require('./stt_stream_deepgram');
const transcriptBuffer = require('./transcript_buffer');
const { logInfo, logError } = require('../logging/file_logger');

// Config
const TRIGGER_KEYWORDS = ["katbot", "hey kat", "listen kat", "kat", "meow", "here kitty kitty"];
const SILENCE_THRESHOLD_MS = 500;

// State Management
const activeStreams = new Map(); // userId -> { dgStream, decoder, opusStream }

/**
 * Manages continuous listening for a voice connection.
 */
function startListening(connection, client) {
    const receiver = connection.receiver;
    const guildId = connection.joinConfig.guildId;

    // Handle new speakers
    receiver.speaking.on('start', (userId) => {
        if (activeStreams.has(userId)) return;

        const user = client.users.cache.get(userId);
        if (!user || user.bot) return;

        setupUserStream(receiver, user, guildId, client);
    });
}

/**
 * Sets up a persistent STT stream for a user.
 */
function setupUserStream(receiver, user, guildId, client) {
    logInfo(`Setting up listener for ${user.username}`, "VoiceListener");

    // 1. Create Deepgram Stream
    const dgStream = createDeepgramStream(user, (transcript) => {
        // Log every finalized transcript for debugging triggers
        if (transcript.isFinal) {
            logInfo(`Transcript (${user.username}): ${transcript.text}`, "VoiceListener");
            transcriptBuffer.addEntry(guildId, user.username, transcript.text);
            
            // Check for trigger keywords in finalized speech
            const lowerText = transcript.text.toLowerCase();
            const isTriggered = TRIGGER_KEYWORDS.some(kw => lowerText.includes(kw));

            if (isTriggered) {
                logInfo(`Keyword trigger detected from ${user.username}: "${lowerText}"`, "VoiceTrigger");
                triggerAIResponse(guildId, client, user);
            }
        }
    });

    // 2. Subscribe to user audio with AfterSilence behavior
    const opusStream = receiver.subscribe(user.id, {
        end: {
            behavior: EndBehaviorType.AfterSilence,
            duration: SILENCE_THRESHOLD_MS,
        },
    });

    // 3. Decode Opus to Linear16
    const decoder = new prism.opus.Decoder({
        frameSize: 960,
        channels: 2,
        rate: 48000
    });

    opusStream.on('data', (chunk) => {
        if (Math.random() < 0.05) logInfo(`Received Opus packet (${chunk.length} bytes) from ${user.username}`, "VoiceListener");
    });

    opusStream.pipe(decoder);

    decoder.on('data', (chunk) => {
        if (Math.random() < 0.01) logInfo(`Sending audio chunk (${chunk.length} bytes) to Deepgram`, "VoiceListener");
        dgStream.send(chunk);
    });

    // Store for cleanup
    activeStreams.set(user.id, { dgStream, decoder, opusStream });

    // Cleanup when stream ends (e.g. user leaves or 5s silence)
    opusStream.on('end', () => {
        logInfo(`Stream ended for ${user.username}`, "VoiceLifecycle");
        cleanupUserStream(user.id);
    });

    opusStream.on('error', (err) => {
        logError(err, `Opus Stream Error for ${user.username}`);
        cleanupUserStream(user.id);
    });
}

/**
 * Cleans up resources for a specific user.
 */
function cleanupUserStream(userId) {
    const active = activeStreams.get(userId);
    if (active) {
        try {
            active.dgStream.finish();
            active.decoder.destroy();
            active.opusStream.destroy();
        } catch (e) {}
        activeStreams.delete(userId);
    }
}

/**
 * Global cleanup for a guild (e.g. when bot leaves VC).
 */
function stopListening(guildId, client) {
    // In this simple implementation, we check which active streams belong to users in this guild
    // A more robust way would be mapping userId -> guildId
    for (const [userId, stream] of activeStreams.entries()) {
        cleanupUserStream(userId);
    }
    transcriptBuffer.clear(guildId);
}

/**
 * Triggers the AI response sequence.
 */
async function triggerAIResponse(guildId, client, user) {
    const triggerHandler = require('../../triggers/voice_trigger_handler');
    const guild = client.guilds.cache.get(guildId);
    const member = await guild.members.fetch(user.id).catch(() => null);
    
    if (guild && member) {
        triggerHandler.handleVoiceTrigger(guild, member, client);
    }
}

module.exports = { startListening, stopListening, cleanupUserStream };
