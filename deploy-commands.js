const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { logError, logInfo } = require('./services/logging/file_logger');
require('dotenv').config();

const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config/bot_config.json'), 'utf8'));

// Use values from config or env
config.clientId = process.env.CLIENT_ID || config.clientId;

if (!config.clientId) {
    logError("Client ID is missing in config/bot_config.json or .env", "Deploy Commands");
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
        const msg = `Started refreshing ${commands.length} application (/) commands globally.`;
        logInfo(msg, "Deploy Commands");
        console.log(msg);

        // Register Global Commands
        const data = await rest.put(
            Routes.applicationCommands(config.clientId),
            { body: commands },
        );

        const successMsg = `Successfully reloaded ${data.length} application (/) commands globally.`;
        logInfo(successMsg, "Deploy Commands");
        console.log(successMsg);
        console.log("Note: Global commands may take up to an hour to propagate.");
    } catch (error) {
        logError(error, "Deploy Commands Error");
        console.error(error);
    }
})();
