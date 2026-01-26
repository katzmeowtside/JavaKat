const { MessageFlags, SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { sendLog, sendErrorLog } = require('../../services/logging/logger');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeouts a member. MOD/ADMIN only')
        .addUserOption(option => option.setName('user').setDescription('The user to timeout.').setRequired(true))
        .addIntegerOption(option => option.setName('duration').setDescription('Duration in minutes.').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('The reason for timeout.').setRequired(false)),
    async execute(interaction) {
        const isUserOwner = await isOwner(interaction.client, interaction);
        const isUserMod = await isServerModOrAdmin(interaction.client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const duration = interaction.options.getInteger('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);

        if (!member) {
            return interaction.reply({ content: "User not found in this server.", flags: [MessageFlags.Ephemeral] });
        }

        if (!member.moderatable) {
            return interaction.reply({ content: "I cannot timeout this user. My role might be lower than theirs.", flags: [MessageFlags.Ephemeral] });
        }

        try {
            await member.timeout(duration * 60 * 1000, reason);
            await interaction.reply({ content: `🔇 **Timed out** ${user.tag} for ${duration} minutes. Reason: ${reason}` });
            await sendLog(interaction.client, interaction.guild.id, `🔇 **Timeout**: ${interaction.user} timed out ${user.tag} (\`${user.id}\`) for ${duration}m. Reason: ${reason}`);
        } catch (error) {
            logError(error, `Timeout Error | Target: ${user.tag} | Executor: ${interaction.user.tag} (${interaction.user.id})`);
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.reply({ content: `❌ Failed to timeout ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
