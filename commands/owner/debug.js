const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');
const { JsonStore } = require('../../services/storage/json_store');

// We'll use a simple JSON store for bot settings for now
const settingsDb = new JsonStore('bot_settings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('debug')
        .setDescription('Toggles debug mode. (DEV only)')
        .addBooleanOption(option => 
            option.setName('state')
                .setDescription('Set debug mode state.')
                .setRequired(false)
        ),
    async execute(interaction) {
        console.log("DEBUG COMMAND ARGS:", typeof interaction.client, typeof interaction);
        console.log("Interaction keys:", interaction ? Object.keys(interaction) : "null");
        
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const newState = interaction.options.getBoolean('state');
        const currentSettings = settingsDb.get('config') || { debug: false };

        if (newState === null) {
            // Just check status
            return interaction.reply({ content: `🛠️ Debug mode is currently **${currentSettings.debug ? 'ON' : 'OFF'}**.`, flags: [MessageFlags.Ephemeral] });
        }

        currentSettings.debug = newState;
        settingsDb.set('config', currentSettings);

        // Update a global property on the client for easy access elsewhere without reading DB every time
        interaction.client.debugMode = newState;

        await interaction.reply({ content: `🛠️ Debug mode set to **${newState ? 'ON' : 'OFF'}**.`, flags: [MessageFlags.Ephemeral] });
    },
};
