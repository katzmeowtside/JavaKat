const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { logError, logInfo } = require('../services/logging/file_logger');
require('dotenv').config();

const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/bot_config.json'), 'utf8'));

// Ensure we have the necessary IDs
const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID || config.clientId;
const guildId = process.argv[2] || process.env.GUILD_ID;

if (!token || !clientId || !guildId) {
    logError("Missing DISCORD_TOKEN or CLIENT_ID. Also provide GUILD_ID as an argument or env var.", "Clear Guild Commands");
    logInfo("Usage: node scripts/clear_guild_commands.js <guild_id>", "Clear Guild Commands");
    process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        logInfo(`Clearing guild-specific commands for guild: ${guildId}...`, "Clear Guild Commands");

        // Put an empty array to the guild commands endpoint to clear them
        await rest.put(
            Routes.applicationGuildCommands(clientId, guildId),
            { body: [] },
        );

        logInfo('Successfully deleted all guild commands.', "Clear Guild Commands");
        logInfo('Your client should now only show the global commands (reload Discord with Ctrl+R if needed).', "Clear Guild Commands");
    } catch (error) {
        logError(error, "Clear Guild Commands Error");
    }
})();
