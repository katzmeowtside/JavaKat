const { 
    joinVoiceChannel, 
    createAudioPlayer, 
    createAudioResource, 
    AudioPlayerStatus, 
    VoiceConnectionStatus, 
    getVoiceConnection,
    entersState,
    NoSubscriberBehavior,
    StreamType
} = require('@discordjs/voice');
const fs = require('fs');
const { logError } = require('../logging/file_logger');

// State Management
const connections = new Map();
const players = new Map();
const queues = new Map(); // guildId -> Array of { type: 'file'|'stream', data: string|Readable }

/**
 * Joins a voice channel and starts listening.
 */
async function joinChannel(channel, client) {
    const existing = getVoiceConnection(channel.guild.id);
    if (existing) return existing;

    const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: channel.guild.id,
        adapterCreator: channel.guild.voiceAdapterCreator,
        selfDeaf: false,
    });

    try {
        await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
        connections.set(channel.guild.id, connection);
        
        // Kickstart the connection to ensure audio reception
        // Some Discord servers won't send audio until the bot has sent something
        const player = getOrCreatePlayer(channel.guild.id);
        connection.subscribe(player);
        // We don't need to play anything, just being subscribed often helps, 
        // but let's play a tiny bit of silence if needed.

        // Start continuous listening
        const { startListening } = require('./voice_listener');
        startListening(connection, client);

        connection.on(VoiceConnectionStatus.Disconnected, async () => {
            try {
                await Promise.race([
                    entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                    entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
                ]);
            } catch (error) {
                cleanup(channel.guild.id);
            }
        });

        return connection;
    } catch (error) {
        connection.destroy();
        throw error;
    }
}

function cleanup(guildId) {
    const connection = connections.get(guildId) || getVoiceConnection(guildId);
    if (connection) {
        // Stop listening and cleanup guild-specific streams
        const { stopListening } = require('./voice_listener');
        stopListening(guildId);
        
        connection.destroy();
        connections.delete(guildId);
    }
    const player = players.get(guildId);
    if (player) {
        player.stop();
        players.delete(guildId);
    }
    queues.delete(guildId);
}

function getOrCreatePlayer(guildId) {
    let player = players.get(guildId);
    if (player) return player;

    player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
    player._currentResource = null;

    player.on(AudioPlayerStatus.Idle, () => {
        // Cleanup if the previous resource was a temp file
        if (player._currentResource?.metadata?.isTempFile) {
            const path = player._currentResource.metadata.path;
            if (fs.existsSync(path)) fs.unlink(path, () => {});
        }
        processQueue(guildId);
    });

    player.on('error', error => {
        logError(error, `Audio Player Error [Guild: ${guildId}]`);
        processQueue(guildId);
    });

    players.set(guildId, player);
    return player;
}

/**
 * Adds audio to the playback queue.
 * @param {string} guildId 
 * @param {string|Readable} source - Path or Stream
 * @param {Object} options - { isTempFile: boolean }
 */
async function playAudio(guildId, source, options = {}) {
    const connection = connections.get(guildId) || getVoiceConnection(guildId);
    if (!connection) return;

    let queue = queues.get(guildId);
    if (!queue) {
        queue = [];
        queues.set(guildId, queue);
    }

    queue.push({ source, options });

    const player = getOrCreatePlayer(guildId);
    connection.subscribe(player);

    if (player.state.status === AudioPlayerStatus.Idle) {
        processQueue(guildId);
    }
}

function processQueue(guildId) {
    const queue = queues.get(guildId);
    if (!queue || queue.length === 0) return;

    const player = getOrCreatePlayer(guildId);
    if (player.state.status !== AudioPlayerStatus.Idle) return;

    const { source, options } = queue.shift();

    let resource;
    if (typeof source === 'string') {
        resource = createAudioResource(source, { inlineVolume: true });
        resource.metadata = { isTempFile: options.isTempFile, path: source };
    } else {
        // It's a stream
        resource = createAudioResource(source, { 
            inlineVolume: true,
            inputType: StreamType.Arbitrary 
        });
    }
    
    player._currentResource = resource;
    player.play(resource);
}

/**
 * High-level speak function that chooses the best engine.
 */
async function speak(guildId, text) {
    const { getSpeechStream } = require('./tts_service');
    
    // User prefers ElevenLabs for all autonomous speech
    const engine = getSpeechStream;
    
    try {
        const stream = await engine(text);
        await playAudio(guildId, stream);
    } catch (error) {
        logError(error, "Voice Manager speak Error");
        throw error;
    }
}

module.exports = {
    joinChannel,
    leaveChannel: (id) => cleanup(id),
    playAudio,
    speak,
    getVoiceConnection: (guildId) => connections.get(guildId) || getVoiceConnection(guildId)
};
