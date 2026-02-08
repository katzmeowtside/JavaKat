const { SlashCommandBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete messages.')
        .addIntegerOption(o => o.setName('amount').setDescription('Amount (max 100)').setRequired(true)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const amount = Math.min(interaction.options.getInteger('amount'), 100);
        if (!interaction.channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: "Missing permissions.", flags: [MessageFlags.Ephemeral] });
        }
        
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        try {
            const deleted = await interaction.channel.bulkDelete(amount, true);
            await interaction.editReply(`🧹 Purged ${deleted.size} messages.`);
            await sendLog(interaction.client, interaction.guild.id, `🧹 **Purge**: ${interaction.user} purged ${deleted.size} messages in ${interaction.channel}.`);
        } catch (e) {
            await interaction.editReply('❌ Purge failed.');
        }
    }
};
