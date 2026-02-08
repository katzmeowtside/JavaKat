const { SlashCommandBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');
const { logError } = require('../../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a user.')
        .addUserOption(o => o.setName('user').setDescription('User to ban').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false))
        .addBooleanOption(o => o.setName('delete_messages').setDescription('Delete msgs from last 7 days?').setRequired(false)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const deleteMessages = interaction.options.getBoolean('delete_messages') || false;
        
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        if (member && !member.bannable) return interaction.reply({ content: "❌ Cannot ban this user (higher role or admin).", flags: [MessageFlags.Ephemeral] });

        try {
            await interaction.guild.members.ban(user, { reason, deleteMessageSeconds: deleteMessages ? 604800 : 0 });
            await interaction.reply(`🔨 **Banned** ${user.tag} for: ${reason}`);
            await sendLog(interaction.client, interaction.guild.id, `🔨 **Ban**: ${interaction.user} banned ${user.tag}. Reason: ${reason}`);
        } catch (e) {
            logError(e, `Ban Error`);
            await interaction.reply({ content: `❌ Failed to ban ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
