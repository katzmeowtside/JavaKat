const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');
const { logError } = require('../../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a user.')
        .addUserOption(o => o.setName('user').setDescription('User to kick').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);

        if (!member) return interaction.reply({ content: "User not in server.", flags: [MessageFlags.Ephemeral] });
        if (!member.kickable) return interaction.reply({ content: "❌ Cannot kick this user.", flags: [MessageFlags.Ephemeral] });

        try {
            await member.kick(reason);
            await interaction.reply(`👢 **Kicked** ${user.tag}. Reason: ${reason}`);
            await sendLog(interaction.client, interaction.guild.id, `👢 **Kick**: ${interaction.user} kicked ${user.tag}. Reason: ${reason}`);
        } catch (e) {
            logError(e, `Kick Error`);
            await interaction.reply({ content: `❌ Failed to kick ${user.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
