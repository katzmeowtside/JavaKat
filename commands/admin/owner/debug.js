const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const botSettings = new JsonStore('bot_settings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('debug')
        .setDescription('Toggle debug (Owner only).')
        .addBooleanOption(o => o.setName('state').setDescription('State').setRequired(false)),

    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) return interaction.reply({ content: "🚫 Owner only.", flags: [MessageFlags.Ephemeral] });
        const state = interaction.options.getBoolean('state');
        const set = botSettings.get('config') || { debug: false };
        if (state === null) return interaction.reply({ content: `Debug: ${set.debug}`, flags: [MessageFlags.Ephemeral] });
        set.debug = state;
        botSettings.set('config', set);
        interaction.client.debugMode = state;
        await interaction.reply({ content: `Debug set to ${state}.`, flags: [MessageFlags.Ephemeral] });
    }
};
