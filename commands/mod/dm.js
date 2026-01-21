const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dm')
        .setDescription('Sends a direct message to a specified user.')
        .addUserOption(option =>
            option.setName('target_user')
                .setDescription('The user to send the DM to.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('message')
                .setDescription('The message content to send.')
                .setRequired(true)),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const targetUser = interaction.options.getUser('target_user');
        const messageContent = interaction.options.getString('message');

        try {
            await targetUser.send(messageContent);
            await interaction.reply({ content: `✅ Successfully sent DM to ${targetUser.tag}.`, flags: [MessageFlags.Ephemeral] });
        } catch (error) {
            console.error(`Failed to send DM to ${targetUser.tag}:`, error);
            await interaction.reply({ content: `❌ Failed to send DM to ${targetUser.tag}. They might have DMs disabled or an error occurred.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
