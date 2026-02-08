const { createAudioPlayer, NoSubscriberBehavior, createAudioResource, StreamType } = require("@discordjs/voice");
const VoiceJoinHandler = require("./VoiceJoinHandler");
const AudioReceivePipeline = require("./AudioReceivePipeline");
const { getSpeechStream } = require("./tts_service");
const { logError } = require("../logging/file_logger");

class VoiceManager {
    constructor(client, stt, transcriptBuffer) {
        this.client = client;
        this.stt = stt;
        this.transcriptBuffer = transcriptBuffer;
        this.joinHandler = new VoiceJoinHandler(client);
        this.receivePipeline = new AudioReceivePipeline(client, stt, transcriptBuffer);
        this.connection = null;
        this.player = createAudioPlayer({
            behaviors: {
                noSubscriber: NoSubscriberBehavior.Play,
            },
        });

        this.player.on('error', error => {
            logError(error, 'Audio Player Error');
        });
    }

    async joinChannel(channel) {
        try {
            this.connection = await this.joinHandler.join(channel);
            this.connection.subscribe(this.player);
            this.receivePipeline.setup(this.connection);
            return this.connection;
        } catch (error) {
            logError(error, "Voice Join Error");
            throw error;
        }
    }

    playAudio(resource) {
        if (this.player) {
            this.player.play(resource);
        }
    }

    async speak(text) {
        try {
            const stream = await getSpeechStream(text);
            const resource = createAudioResource(stream, {
                inputType: StreamType.Arbitrary,
                inlineVolume: true
            });
            this.playAudio(resource);
        } catch (error) {
            logError(error, "VoiceManager Speak Error");
        }
    }

    leave() {
        if (this.connection) {
            this.connection.destroy();
            this.connection = null;
        }
    }
}

module.exports = VoiceManager;
