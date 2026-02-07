const { EndBehaviorType } = require('@discordjs/voice');
const prism = require('prism-media');
const { createDeepgramStream } = require('./stt_stream_deepgram');
const { speakAIResponse } = require('../../events/voice_interactions');

const KEYWORDS = ["katbot", "storm", "hey", "listen", "casper"];
const userCooldowns = new Map();
const COOLDOWN_MS = 2000; 

// Track active streams per user
const activeStreams = new Map();
const SILENCE_CLOSE_MS = 5000; // 5 seconds of silence before closing

/**
 * Manages persistent streaming per user.
 */
function handleVoiceStream(connection, user, client) {
    if (user.bot) return;

    console.log(`[Stream] handleVoiceStream called for ${user.tag}`);

    // If already streaming this user, don't create another
    if (activeStreams.has(user.id)) {
        console.log(`[Stream] Existing stream found for ${user.tag}, skipping.`);
        return;
    }

    const receiver = connection.receiver;
    
    // 1. Setup Persistent Deepgram Stream
    const dgStream = createDeepgramStream(async (transcript, isFinal) => {
        if (!transcript) return;
        
        console.log(`[LIVE] ${user.tag}: ${transcript}`);
        
        const lowerText = transcript.toLowerCase();
        const isTriggered = KEYWORDS.some(kw => lowerText.includes(kw));

        if (isTriggered) {
            const now = Date.now();
            if (userCooldowns.has(user.id) && now < userCooldowns.get(user.id)) {
                console.log(`[TRIGGER] Keyword detected, but user ${user.tag} is on cooldown.`);
                return;
            }

            userCooldowns.set(user.id, now + COOLDOWN_MS);
            
            try {
                const guild = client.guilds.cache.get(connection.joinConfig.guildId);
                const member = await guild.members.fetch(user.id);
                
                console.log(`[TRIGGER] Keyword detected for ${user.tag}. Starting AI response.`);
                await speakAIResponse(guild, member, client, transcript);
            } catch (err) {
                console.error("Real-time Trigger Error:", err);
            }
        }
    });

    console.log(`[Stream] Subscribing to user ${user.tag}...`);

    // 2. Subscribe with longer silence window
    const opusStream = receiver.subscribe(user.id, {
        end: {
            behavior: EndBehaviorType.AfterSilence,
            duration: SILENCE_CLOSE_MS, 
        },
    });

    const decoder = new prism.opus.Decoder({
        frameSize: 960,
        channels: 2,
        rate: 48000
    });

    opusStream.pipe(decoder);

    decoder.on('data', (chunk) => {
        if (Math.random() < 0.01) console.log(`[Stream] Audio chunk flowing: ${chunk.length} bytes from ${user.tag}`);
        dgStream.send(chunk);
    });

    // Register active stream
    activeStreams.set(user.id, { dgStream, decoder, opusStream });

    // Cleanup when user stops speaking for 5s or leaves
    opusStream.on('end', () => {
        console.log(`[Lifecycle] Stream ended for ${user.tag} (Silence timeout reached)`);
        dgStream.finish();
        decoder.destroy();
        activeStreams.delete(user.id);
    });

    opusStream.on('error', (err) => {
        console.error(`[Stream] Opus Stream Error for ${user.tag}:`, err);
        dgStream.finish();
        decoder.destroy();
        activeStreams.delete(user.id);
    });
}

/**
 * Force cleanup when a user leaves the VC.
 */
function cleanupUserStream(userId) {
    const active = activeStreams.get(userId);
    if (active) {
        console.log(`[Lifecycle]: Closing stream for ${userId} (User left VC)`);
        active.dgStream.finish();
        active.decoder.destroy();
        active.opusStream.destroy();
        activeStreams.delete(userId);
    }
}

module.exports = { handleVoiceStream, cleanupUserStream };
