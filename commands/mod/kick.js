const { MessageFlags, SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { sendLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kicks a member from the server.')
        .addUserOption(option => option.setName('user').setDescription('The user to kick.').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('The reason for kicking.').setRequired(false)),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);

        if (!member) {
            return interaction.reply({ content: "User not found in this server.", flags: [MessageFlags.Ephemeral] });
        }

        if (!member.kickable) {
            return interaction.reply({ content: "I cannot kick this user. My role might be lower than theirs, or they are an admin.", flags: [MessageFlags.Ephemeral] });
        }

        try {
            await member.kick(reason);
            await interaction.reply({ content: `👢 **Kicked** ${user.tag} for: ${reason}` });
            await sendLog(client, interaction.guild.id, `👢 **Kick**: ${interaction.user} kicked ${user.tag} (\\\`${user.id}\\\\\`). Reason: ${reason}`);
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: `❌ Failed to kick ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
