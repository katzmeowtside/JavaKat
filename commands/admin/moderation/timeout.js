const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');
const { logError } = require('../../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeout a user.')
        .addUserOption(o => o.setName('user').setDescription('User to timeout').setRequired(true))
        .addIntegerOption(o => o.setName('duration').setDescription('Minutes').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const duration = interaction.options.getInteger('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);

        if (!member) return interaction.reply({ content: "User not in server.", flags: [MessageFlags.Ephemeral] });
        if (!member.moderatable) return interaction.reply({ content: "❌ Cannot timeout this user.", flags: [MessageFlags.Ephemeral] });

        try {
            await member.timeout(duration * 60 * 1000, reason);
            await interaction.reply(`🔇 **Timed out** ${user.tag} for ${duration}m. Reason: ${reason}`);
            await sendLog(interaction.client, interaction.guild.id, `🔇 **Timeout**: ${interaction.user} timed out ${user.tag}.`);
        } catch (e) {
            logError(e, `Timeout Error`);
            await interaction.reply({ content: `❌ Failed to timeout ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
