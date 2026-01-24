const { JsonStore } = require('../storage/json_store');
const { logError } = require('../logging/file_logger');

// Store structure: { channelId: { content: "msg", lastMessageId: "123" } }
const stickyStore = new JsonStore('sticky_messages.json');

// Memory lock to prevent race conditions or infinite loops
const processingChannels = new Set();

/**
 * Sets a sticky message for a channel.
 * @param {string} channelId 
 * @param {string} content 
 */
function setSticky(channelId, content) {
    stickyStore.set(channelId, {
        content: content,
        lastMessageId: null
    });
}

/**
 * Removes a sticky message from a channel.
 * @param {string} channelId 
 */
function removeSticky(channelId) {
    stickyStore.delete(channelId);
}

/**
 * Checks if a channel has a sticky message.
 * @param {string} channelId 
 */
function hasSticky(channelId) {
    return !!stickyStore.get(channelId);
}

/**
 * Main handler to be called on messageCreate.
 * @param {Message} message 
 */
async function handleStickyMessage(message) {
    if (!message.guild || !message.channel) return;
    
    const channelId = message.channel.id;
    const stickyData = stickyStore.get(channelId);

    if (!stickyData) return;

    // If the message that just triggered this is the sticky message itself, do nothing.
    // We check ID if we have it.
    if (stickyData.lastMessageId && message.id === stickyData.lastMessageId) {
        return;
    }

    // If we are already processing a sticky for this channel, skip to avoid spam/race conditions
    if (processingChannels.has(channelId)) return;

    processingChannels.add(channelId);

    try {
        // Delete the old sticky message if it exists
        if (stickyData.lastMessageId) {
            try {
                // We attempt to fetch and delete. 
                // If it's already deleted or too old (though sticky is usually recent), this might fail.
                // We use catch to ignore errors.
                const oldMsg = await message.channel.messages.fetch(stickyData.lastMessageId).catch(() => null);
                if (oldMsg) {
                    await oldMsg.delete().catch(() => null);
                }
            } catch (e) {
                // Ignore delete errors
            }
        }

        // Send the new sticky message
        const newMsg = await message.channel.send({
            content: "**📌 Sticky Message:**\n" + stickyData.content
        });

        // Update the store with the new ID
        stickyStore.set(channelId, {
            content: stickyData.content,
            lastMessageId: newMsg.id
        });

    } catch (error) {
        logError(error, `Failed to handle sticky message in ${channelId}`);
    } finally {
        // Release the lock after a short delay to prevent instant spamming
        setTimeout(() => {
            processingChannels.delete(channelId);
        }, 1000); // 1 second cooldown per channel
    }
}

module.exports = {
    setSticky,
    removeSticky,
    hasSticky,
    handleStickyMessage
};
