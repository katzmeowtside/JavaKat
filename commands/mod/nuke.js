const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('Deletes a specified number of messages from a user.')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('The user whose messages to delete.')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Number of messages to delete (default: 100, max: 100).')
                .setRequired(false)),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const userToNuke = interaction.options.getUser('user');
        const amount = Math.min(interaction.options.getInteger('amount') || 100, 100); // Max 100 messages at once

        if (!interaction.channel.permissionsFor(client.user).has(PermissionsBitField.Flags.ManageMessages)) {
            return interaction.reply({ content: "I don't have permissions to manage messages in this channel.", flags: [MessageFlags.Ephemeral] });
        }

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        let messages = await interaction.channel.messages.fetch({ limit: amount });
        messages = messages.filter(m => m.author.id === userToNuke.id);

        if (messages.size === 0) {
            return interaction.editReply(`☢️ Found no messages from ${userToNuke.tag} to nuke.`);
        }

        try {
            // Discord's bulkDelete can only delete messages less than 14 days old.
            // For older messages, we'd need to delete one by one, which is rate-limited.
            // For simplicity, we'll stick to bulkDelete for now.
            const deleted = await interaction.channel.bulkDelete(messages, true); // true to filter messages older than 14 days
            await interaction.editReply(`☢️ Nuked ${deleted.size} messages from ${userToNuke.tag}.`);
        } catch (error) {
            console.error('Nuke command error:', error);
            await interaction.editReply('❌ An error occurred while trying to nuke messages.');
        }
    },
};
