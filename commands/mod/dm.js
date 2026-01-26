const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dm')
        .setDescription('Sends a direct message to a specified user. MOD/ADMIN only')
        .addUserOption(option =>
            option.setName('target_user')
                .setDescription('The user to send the DM to.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('message')
                .setDescription('The message content to send.')
                .setRequired(true)),
    async execute(interaction) {
        const isUserOwner = await isOwner(interaction.client, interaction);
        const isUserMod = await isServerModOrAdmin(interaction.client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const targetUser = interaction.options.getUser('target_user');
        const messageContent = interaction.options.getString('message');

        try {
            await targetUser.send(messageContent);
            await interaction.reply({ content: `✅ Successfully sent DM to ${targetUser.tag}.`, flags: [MessageFlags.Ephemeral] });
        } catch (error) {
            logError(error, `Failed to send DM to ${targetUser.tag}`);
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.reply({ content: `❌ Failed to send DM to ${targetUser.tag}. They might have DMs disabled or an error occurred.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};