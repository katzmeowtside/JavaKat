const { createClient, LiveTranscriptionEvents } = require("@deepgram/sdk");
const { logError } = require("../logging/file_logger");

const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

/**
 * Creates a streaming STT instance for a specific user.
 * @param {Function} onTranscript - Callback for real-time transcript processing.
 */
function createDeepgramStream(onTranscript) {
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
        console.log("[Deepgram] Stream opened.");
    });

    // Handle transcripts in real-time
    live.on(LiveTranscriptionEvents.Transcript, (data) => {
        const transcript = data.channel.alternatives[0].transcript;
        if (!transcript) return;

        console.log(Date.now(), transcript);

        // Pass to the trigger handler immediately
        onTranscript(transcript, data.is_final);
    });

    live.on(LiveTranscriptionEvents.Close, () => {
        console.log("[Deepgram] Stream closed.");
    });

    live.on(LiveTranscriptionEvents.Error, (err) => {
        logError(err, "Deepgram Stream Error");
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