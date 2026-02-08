const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder().setName('shutdown').setDescription('Shutdown bot (Owner only).'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) return interaction.reply({ content: "🚫 Owner only.", flags: [MessageFlags.Ephemeral] });
        await interaction.reply("Shutting down.");
        process.exit(0);
    }
};
