const { MessageFlags, SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { sendLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('Deletes all messages from a specific user in the channel (recent ones).')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('The user whose messages to delete.')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Number of messages to scan (max: 100). Default: 100')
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
            return interaction.editReply(`No messages found from ${userToNuke.tag} in the last ${amount} messages.`);
        }

        try {
            const deleted = await interaction.channel.bulkDelete(messages, true);
            await interaction.editReply(`💥 Nuked ${deleted.size} messages from ${userToNuke.tag}.`);
            
            // Log action
            await sendLog(client, interaction.guild.id, `💥 **Nuke**: ${interaction.user} nuked ${deleted.size} messages from ${userToNuke} in ${interaction.channel}.`);
        } catch (error) {
            console.error('Nuke command error:', error);
            await interaction.editReply('❌ An error occurred while trying to nuke messages.');
        }
    },
};
