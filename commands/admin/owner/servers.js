const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder().setName('servers').setDescription('List servers (Owner only).'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) return interaction.reply({ content: "🚫 Owner only.", flags: [MessageFlags.Ephemeral] });
        const list = interaction.client.guilds.cache.map(g => `${g.name} (${g.memberCount})`).join('\n') || "None";
        await interaction.reply({ content: `Servers:\n${list}`, flags: [MessageFlags.Ephemeral] });
    }
};