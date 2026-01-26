const { JsonStore } = require('../storage/json_store');
const { logError } = require('../logging/file_logger');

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
    const emojiName = reaction.emoji.id ? `<:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
    
    const rrConfig = config.reactions.find(r => 
        r.emoji === reaction.emoji.name || 
        r.emoji === reaction.emoji.toString() ||
        r.emoji === emojiName
    );

    if (!rrConfig) return;

    console.log(`[ReactRole] Adding role for user ${user.tag} on message ${messageId} with emoji ${emojiName}`);

    try {
        const guild = reaction.message.guild;
        if (!guild) return;

        const member = await guild.members.fetch(user.id);
        const role = guild.roles.cache.get(rrConfig.role);

        if (role && !member.roles.cache.has(role.id)) {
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

    const emojiName = reaction.emoji.id ? `<:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
    const rrConfig = config.reactions.find(r => 
        r.emoji === reaction.emoji.name || 
        r.emoji === reaction.emoji.toString() ||
        r.emoji === emojiName
    );

    if (!rrConfig) return;

    console.log(`[ReactRole] Removing role for user ${user.tag} on message ${messageId} with emoji ${emojiName}`);

    try {
        const guild = reaction.message.guild;
        if (!guild) return;

        const member = await guild.members.fetch(user.id);
        const role = guild.roles.cache.get(rrConfig.role);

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
