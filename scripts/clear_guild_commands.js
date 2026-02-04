const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/bot_config.json'), 'utf8'));

// Ensure we have the necessary IDs
const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID || config.clientId;
const guildId = process.argv[2] || process.env.GUILD_ID;

if (!token || !clientId || !guildId) {
    console.error("Error: Missing DISCORD_TOKEN or CLIENT_ID. Also provide GUILD_ID as an argument or env var.");
    console.log("Usage: node scripts/clear_guild_commands.js <guild_id>");
    process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        console.log(`Clearing guild-specific commands for guild: ${guildId}...`);

        // Put an empty array to the guild commands endpoint to clear them
        await rest.put(
            Routes.applicationGuildCommands(clientId, guildId),
            { body: [] },
        );

        console.log('Successfully deleted all guild commands.');
        console.log('Your client should now only show the global commands (reload Discord with Ctrl+R if needed).');
    } catch (error) {
        console.error(error);
    }
})();
