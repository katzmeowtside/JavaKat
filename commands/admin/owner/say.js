const { SlashCommandBuilder, MessageFlags, EmbedBuilder } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('say')
        .setDescription('Bot say (Owner only).')
        .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true))
        .addBooleanOption(o => o.setName('embed').setDescription('Embed?').setRequired(false)),

    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) return interaction.reply({ content: "🚫 Owner only.", flags: [MessageFlags.Ephemeral] });
        const message = interaction.options.getString('message');
        const embed = interaction.options.getBoolean('embed') || false;
        try {
            if (embed) await interaction.channel.send({ embeds: [new EmbedBuilder().setDescription(message).setColor(0x9b59b6)] });
            else await interaction.channel.send(message);
            await interaction.reply({ content: "Sent.", flags: [MessageFlags.Ephemeral] });
        } catch(e) { await interaction.reply({ content: "Failed.", flags: [MessageFlags.Ephemeral] }); }
    }
};
