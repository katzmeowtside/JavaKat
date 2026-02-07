const { JsonStore } = require('../storage/json_store');
const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const { logError, logWarn } = require('./file_logger');

const configStore = new JsonStore('server_configs.json');
const botSettings = new JsonStore('bot_settings.json');

async function sendErrorLog(client, error, contextObj) {
    const settings = botSettings.get('config') || {};
    const channelId = settings.error_log_channel;
    
    if (!channelId) return;

    try {
        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (!channel) return;

        let commandName = 'Unknown Command';
        let user = { tag: 'Unknown User', id: 'N/A' };
        let channelName = 'Unknown Channel';
        let guildName = 'DMs/Global';

        if (contextObj) {
            if (contextObj.commandName) {
                // It's an interaction
                commandName = `/${contextObj.commandName}`;
                user = contextObj.user;
                channelName = contextObj.channel?.name || 'Unknown Channel';
                guildName = contextObj.guild?.name || 'DMs/Global';
            } else if (contextObj.author) {
                // It's a message
                commandName = 'AI Chat / Message Event';
                user = contextObj.author;
                channelName = contextObj.channel?.name || 'Unknown Channel';
                guildName = contextObj.guild?.name || 'DMs/Global';
            }
        }

        // Truncate error message if too long
        let errorMessage = error.stack || error.message || String(error);
        if (errorMessage.length > 1000) {
            errorMessage = errorMessage.substring(0, 1000) + '... (truncated)';
        }

        const embed = new EmbedBuilder()
            .setTitle('🚨 Global System Error')
            .setColor(0xFF0000) // Red
            .addFields(
                { name: 'Source', value: `\`${commandName}\``, inline: true },
                { name: 'User', value: `${user.tag || user} (\`${user.id}\`)`, inline: true },
                { name: 'Location', value: `**Server:** ${guildName}\n**Channel:** #${channelName}`, inline: false },
                { name: 'Error', value: `\`\`\`${errorMessage}\`\`\`` }
            )
            .setTimestamp()
            .setFooter({ text: 'JavaKat Pager System' });

        await channel.send({ embeds: [embed] });

    } catch (logErr) {
        logError(logErr, "Failed to send error log to Discord Central");
    }
}

async function sendLog(client, guildId, message) {
    const guildConfig = configStore.get(guildId);
    if (!guildConfig || !guildConfig.logging_channel) return;

    const channelId = guildConfig.logging_channel;
    try {
        const channel = await client.channels.fetch(channelId);
        if (channel) {
            await channel.send(message);
        }
    } catch (error) {
        if (error.code === 50001) {
            logWarn(`Missing Access to log channel ${channelId} in guild ${guildId}. Please check permissions.`, 'Logger');
        } else {
            logError(error, `Error sending log to channel ${channelId}`);
        }
    }
}

async function handleMessageDelete(message) {
    if (!message.guild) return;

    // Handle Uncached / Partial Messages (Author unknown)
    if (!message.author) {
        const logMsg = 
            `🗑️ **Message Deleted (Uncached)**\n` +
            `**Channel**: ${message.channel}\n` +
            `**ID**: ${message.id}\n` +
            `*Content and Author unknown (message was too old or bot restarted).*`;
        await sendLog(message.client, message.guild.id, logMsg);
        return;
    }

    if (message.author.bot) return;

    const logMsg = 
        `🗑️ **Message Deleted**\n` +
        `**Author**: ${message.author} (\`${message.author.id}\`)\n` +
        `**Channel**: ${message.channel}\n` +
        `**Content**: ${message.content ? `\
\
${message.content}\n\
\
` : '_No text content_'}\n` +
        `**ID**: ${message.id}`;

    await sendLog(message.client, message.guild.id, logMsg);
}

async function handleMessageUpdate(oldMessage, newMessage) {
    if (!oldMessage.guild) return;
    if (!newMessage.author && !oldMessage.author) return; // Can't identify author
    const author = newMessage.author || oldMessage.author;
    if (author && author.bot) return;

    // If partials, content might be null/undefined.
    if (oldMessage.partial && !oldMessage.content) {
        // We can't compare content if old is missing.
        // Usually we only care if content changed.
        return; 
    }
    
    if (oldMessage.content === newMessage.content) return;

    const logMsg = 
        `📝 **Message Edited**\n` +
        `**Author**: ${author} (\`${author.id}\`)\n` +
        `**Channel**: ${newMessage.channel}\n` +
        `**Before**: ${oldMessage.content ? `\
\
${oldMessage.content}\n\
\
` : '_No text content_'}\n` +
        `**After**: ${newMessage.content ? `\
\
${newMessage.content}\n\
\
` : '_No text content_'}\n` +
        `**Link**: ${newMessage.url}\n` +
        `**ID**: ${newMessage.id}`;

    await sendLog(newMessage.client, newMessage.guild.id, logMsg);
}

async function handleGuildMemberAdd(member) {
    const logMsg = `📥 **Member Joined**: ${member} (\`${member.id}\`)
`;
    await sendLog(member.client, member.guild.id, logMsg);
}

async function handleGuildMemberRemove(member) {
    let logMsg = `📤 **Member Left**: ${member} (\`${member.id}\`)
`;

    // Check audit logs for kick
    try {
        const fetchedLogs = await member.guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MemberKick,
        });
        const kickLog = fetchedLogs.entries.first();

        if (kickLog) {
            const { target, executor, createdTimestamp } = kickLog;
            // Check if the kick was recent (within last 5 seconds)
            if (target.id === member.id && Date.now() - createdTimestamp < 5000) {
                 logMsg = `🥾 **Member Kicked**: ${member} (\`${member.id}\`) by ${executor}`;
            }
        }
    } catch (error) {
        // Ignore permission errors or other failures
    }

    await sendLog(member.client, member.guild.id, logMsg);
}

async function handleGuildBanAdd(ban) {
    const logMsg = `🔨 **Member Banned**: ${ban.user} (\`${ban.user.id}\`)
`;
    await sendLog(ban.client, ban.guild.id, logMsg);
}

async function handleGuildBanRemove(ban) {
    const logMsg = `🔓 **Member Unbanned**: ${ban.user} (\`${ban.user.id}\`)
`;
    await sendLog(ban.client, ban.guild.id, logMsg);
}

async function handleChannelPinsUpdate(channel, time) {
    if (!channel.guild) return;
    const logMsg = `📌 **Pins Updated** in ${channel} at ${time ? time : 'Unknown time'}`;
    await sendLog(channel.client, channel.guild.id, logMsg);
}

async function handleGuildMemberUpdate(oldMember, newMember) {
    const guildId = newMember.guild.id;

    // Timeout Logging
    if (oldMember.communicationDisabledUntilTimestamp !== newMember.communicationDisabledUntilTimestamp) {
        let logMsg;
        if (newMember.communicationDisabledUntilTimestamp && newMember.communicationDisabledUntilTimestamp > Date.now()) {
            logMsg = `🔇 **Member Timed Out**: ${newMember} until <t:${Math.floor(newMember.communicationDisabledUntilTimestamp / 1000)}:f>`;
        } else {
            logMsg = `🔊 **Member Timeout Removed**: ${newMember}`;
        }
        await sendLog(newMember.client, guildId, logMsg);
    }

    // Role Changes Logging
    const oldRoles = oldMember.roles.cache;
    const newRoles = newMember.roles.cache;

    if (oldRoles.size !== newRoles.size) {
        const addedRoles = newRoles.filter(role => !oldRoles.has(role.id));
        const removedRoles = oldRoles.filter(role => !newRoles.has(role.id));

        if (addedRoles.size > 0) {
            for (const role of addedRoles.values()) {
                await sendLog(newMember.client, guildId, `📈 **Role Added**: ${newMember} given **${role.name}**`);
            }
        }

        if (removedRoles.size > 0) {
            for (const role of removedRoles.values()) {
                await sendLog(newMember.client, guildId, `📉 **Role Removed**: ${newMember} removed from **${role.name}**`);
            }
        }
    }
}

module.exports = {
    sendLog,
    sendErrorLog,
    handleMessageDelete,
    handleMessageUpdate,
    handleGuildMemberAdd,
    handleGuildMemberRemove,
    handleGuildBanAdd,
    handleGuildBanRemove,
    handleChannelPinsUpdate,
    handleGuildMemberUpdate
};