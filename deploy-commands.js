const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config/bot_config.json'), 'utf8'));

// Use values from config or env
config.clientId = process.env.CLIENT_ID || config.clientId;
config.guildId = process.env.GUILD_ID || config.guildId;

if (!config.clientId) {
    console.error("Error: Client ID is missing in config/bot_config.json or .env");
    process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, 'commands');

function readCommands(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            readCommands(filePath);
        } else if (file.endsWith('.js')) {
            const command = require(filePath);
            commands.push(command.data.toJSON());
        }
    }
}

readCommands(commandsPath);

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
    try {
        console.log(`Started refreshing ${commands.length} application (/) commands globally.`);

        // Register Global Commands
        const data = await rest.put(
            Routes.applicationCommands(config.clientId),
            { body: commands },
        );

        console.log(`Successfully reloaded ${data.length} application (/) commands globally.`);
        console.log("Note: Global commands may take up to an hour to propagate.");
    } catch (error) {
        console.error(error);
    }
})();
