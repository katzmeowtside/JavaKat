const { MessageFlags, SlashCommandBuilder, PermissionsBitField, PermissionFlagsBits } = require('discord.js');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { sendLog, sendErrorLog } = require('../../services/logging/logger');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Deletes a specified number of messages from the channel. MOD/ADMIN only')
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Number of messages to delete (max: 100).')
                .setRequired(true)),
    async execute(interaction) {
        const isUserOwner = await isOwner(interaction.client, interaction);
        const isUserMod = await isServerModOrAdmin(interaction.client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const amount = Math.min(interaction.options.getInteger('amount'), 100); // Max 100 messages at once

        if (amount <= 0) {
            return interaction.reply({ content: "Please provide a number greater than 0.", flags: [MessageFlags.Ephemeral] });
        }
        
        if (!interaction.channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: "I don't have permissions to manage messages in this channel.", flags: [MessageFlags.Ephemeral] });
        }

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            const deleted = await interaction.channel.bulkDelete(amount, true); // true to filter messages older than 14 days
            await interaction.editReply(`🧹 Purged ${deleted.size} messages.`);
            
            // Log action
            await sendLog(interaction.client, interaction.guild.id, `🧹 **Purge**: ${interaction.user} purged ${deleted.size} messages in ${interaction.channel}.`);
        } catch (error) {
            logError(error, 'Purge command error');
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.editReply('❌ An error occurred while trying to purge messages.');
        }
    },
};