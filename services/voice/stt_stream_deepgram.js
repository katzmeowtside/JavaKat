const { createClient, LiveTranscriptionEvents } = require("@deepgram/sdk");
const { logError, logInfo } = require("../logging/file_logger");

const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

/**
 * Creates a streaming STT instance for a specific user.
 * @param {Object} user - Discord User object.
 * @param {Function} onTranscript - Callback for transcript processing.
 */
function createDeepgramStream(user, onTranscript) {
    const live = deepgram.listen.live({
        model: "nova-2",
        smart_format: true,
        language: "en-US",
        interim_results: true,
        punctuate: true,
        encoding: "linear16",
        sample_rate: 48000,
        channels: 2,
    });

    live.on(LiveTranscriptionEvents.Open, () => {
        logInfo(`STT Stream opened for ${user.username}`, "Deepgram");
    });

    // Handle transcripts in real-time
    live.on(LiveTranscriptionEvents.Transcript, (data) => {
        const transcript = data.channel.alternatives[0].transcript;
        logInfo(`Deepgram Raw: "${transcript}" (is_final: ${data.is_final})`, "Deepgram");
        
        if (!transcript || transcript.trim().length === 0) return;

        // Pass transcript and metadata to the listener
        onTranscript({
            text: transcript,
            isFinal: data.is_final,
            user: user
        });
    });

    live.on(LiveTranscriptionEvents.Close, () => {
        logInfo(`STT Stream closed for ${user.username}`, "Deepgram");
    });

    live.on(LiveTranscriptionEvents.Error, (err) => {
        logError(err, `Deepgram Stream Error (${user.username})`);
    });

    return {
        send: (data) => {
            if (live.getReadyState() === 1) {
                live.send(data);
            }
        },
        finish: () => {
            live.finish();
        }
    };
}

module.exports = { createDeepgramStream };
