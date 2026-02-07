const { JsonStore } = require('../storage/json_store');
const { logError, logWarn } = require('../logging/file_logger');

const configStore = new JsonStore('server_configs.json');

async function handleAutoRole(member) {
    if (member.user.bot) return;

    const guildId = member.guild.id;
    const guildConfig = configStore.get(guildId);

    if (!guildConfig || !guildConfig.autorole_enabled || !guildConfig.autorole_id) return;

    try {
        const role = member.guild.roles.cache.get(guildConfig.autorole_id);
        if (role) {
            await member.roles.add(role, "Auto-role on join");
        } else {
            logWarn(`Role ${guildConfig.autorole_id} not found in guild ${guildId}`, 'AutoRole');
        }
    } catch (error) {
        logError(error, `Error assigning autorole in guild ${guildId}`);
    }
}

module.exports = {
    handleAutoRole
};
