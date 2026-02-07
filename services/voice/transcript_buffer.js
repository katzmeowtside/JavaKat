/**
 * Manages a rolling buffer of voice transcripts per guild.
 */
class TranscriptBuffer {
    constructor(maxSize = 25) {
        this.maxSize = maxSize;
        this.buffers = new Map(); // guildId -> Array of { user, text }
    }

    /**
     * Adds a finalized transcript entry to the guild's buffer.
     * @param {string} guildId 
     * @param {string} username 
     * @param {string} text 
     */
    addEntry(guildId, username, text) {
        if (!text || text.trim().length === 0) return;

        if (!this.buffers.has(guildId)) {
            this.buffers.set(guildId, []);
        }

        const buffer = this.buffers.get(guildId);
        buffer.push({ user: username, text: text.trim() });

        // Keep buffer within size limits
        if (buffer.length > this.maxSize) {
            buffer.shift();
        }
    }

    /**
     * Returns the formatted history for AI context.
     * @param {string} guildId 
     * @returns {string}
     */
    getFormattedHistory(guildId) {
        const buffer = this.buffers.get(guildId) || [];
        if (buffer.length === 0) return "No recent conversation.";

        return buffer
            .map(entry => `${entry.user}: ${entry.text}`)
            .join('\n');
    }

    /**
     * Clears the buffer for a specific guild.
     * @param {string} guildId 
     */
    clear(guildId) {
        this.buffers.delete(guildId);
    }
}

module.exports = new TranscriptBuffer();
