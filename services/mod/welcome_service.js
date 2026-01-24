const { JsonStore } = require('../storage/json_store');
const { logError } = require('../logging/file_logger');

const configStore = new JsonStore('server_configs.json');

async function handleWelcomeMemberAdd(member) {
    const guildId = member.guild.id;
    const guildConfig = configStore.get(guildId);

    if (!guildConfig || !guildConfig.welcome_channel) return;

    const welcomeChannelId = guildConfig.welcome_channel;
    const welcomeChannel = member.guild.channels.cache.get(welcomeChannelId);

    if (welcomeChannel) {
        const welcomeMsg = guildConfig.welcome_message || "Welcome to the server, {member.mention}!";
        const formattedMsg = welcomeMsg
            .replace(/{member.mention}/g, member.toString())
            .replace(/{member.name}/g, member.user.username)
            .replace(/{member.id}/g, member.id)
            .replace(/{server.name}/g, member.guild.name);

        try {
            await welcomeChannel.send(formattedMsg);
        } catch (error) {
            logError(error, `Error sending welcome to channel ${welcomeChannelId}`);
        }
    }
}

module.exports = {
    handleWelcomeMemberAdd
};
