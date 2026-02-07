const { JsonStore } = require('../storage/json_store');
const { logError, logInfo, logWarn } = require('../logging/file_logger');

const standardRrStore = new JsonStore('reaction_roles_standard.json');

async function handleReactionAdd(reaction, user) {
    if (user.bot) return;
    
    try {
        if (reaction.partial) await reaction.fetch();
        if (reaction.message.partial) await reaction.message.fetch();
    } catch (error) {
        logError(error, 'Something went wrong when fetching the message or reaction');
        return;
    }

    const messageId = reaction.message.id;
    const configKey = String(messageId);
    const config = standardRrStore.get(configKey);

    if (!config) return;

    // Determine the emoji identifier (string or name)
    const emojiId = reaction.emoji.id;
    const emojiName = reaction.emoji.name;
    const emojiString = reaction.emoji.toString();
    const customEmojiFormat = emojiId ? `<:${emojiName}:${emojiId}>` : null;
    
    const rrConfig = config.reactions.find(r => 
        r.emoji === emojiName || 
        r.emoji === emojiString ||
        (customEmojiFormat && r.emoji === customEmojiFormat)
    );

    if (!rrConfig) {
        logInfo(`No config found for emoji ${emojiString} (Name: ${emojiName}, ID: ${emojiId}) on message ${messageId}`, 'ReactRole');
        return;
    }

    logInfo(`Adding role ${rrConfig.role} for user ${user.tag} on message ${messageId} with emoji ${emojiString}`, 'ReactRole');

    try {
        const guild = reaction.message.guild;
        if (!guild) return;

        const member = await guild.members.fetch(user.id);
        const role = guild.roles.cache.get(String(rrConfig.role));

        if (!role) {
            logWarn(`Role ${rrConfig.role} not found in guild ${guild.id}`, 'ReactRole');
            return;
        }

        if (!member.roles.cache.has(role.id)) {
            await member.roles.add(role, "Reaction Role Add");
        }
    } catch (error) {
        logError(error, `Failed to add role for reaction`);
    }
}

async function handleReactionRemove(reaction, user) {
    if (user.bot) return;
    
    try {
        if (reaction.partial) await reaction.fetch();
        if (reaction.message.partial) await reaction.message.fetch();
    } catch (error) {
        logError(error, 'Something went wrong when fetching the message or reaction');
        return;
    }

    const messageId = reaction.message.id;
    const configKey = String(messageId);
    const config = standardRrStore.get(configKey);

    if (!config) return;

    const emojiId = reaction.emoji.id;
    const emojiName = reaction.emoji.name;
    const emojiString = reaction.emoji.toString();
    const customEmojiFormat = emojiId ? `<:${emojiName}:${emojiId}>` : null;

    const rrConfig = config.reactions.find(r => 
        r.emoji === emojiName || 
        r.emoji === emojiString ||
        (customEmojiFormat && r.emoji === customEmojiFormat)
    );

    if (!rrConfig) return;

    logInfo(`Removing role ${rrConfig.role} for user ${user.tag} on message ${messageId} with emoji ${emojiString}`, 'ReactRole');

    try {
        const guild = reaction.message.guild;
        if (!guild) return;

        const member = await guild.members.fetch(user.id);
        const role = guild.roles.cache.get(String(rrConfig.role));

        if (role && member.roles.cache.has(role.id)) {
            await member.roles.remove(role, "Reaction Role Remove");
        }
    } catch (error) {
        logError(error, `Failed to remove role for reaction`);
    }
}

module.exports = {
    standardRrStore,
    handleReactionAdd,
    handleReactionRemove
};
