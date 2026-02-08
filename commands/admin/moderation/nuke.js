const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('Nuke messages from a specific user.')
        .addUserOption(o => o.setName('user').setDescription('User to nuke').setRequired(true))
        .addIntegerOption(o => o.setName('amount').setDescription('Scan depth (default 100)').setRequired(false)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const user = interaction.options.getUser('user');
        const amount = Math.min(interaction.options.getInteger('amount') || 100, 100);
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        
        let messages = await interaction.channel.messages.fetch({ limit: amount });
        messages = messages.filter(m => m.author.id === user.id);
        
        if (messages.size === 0) return interaction.editReply('No recent messages found from user.');
        
        try {
            const deleted = await interaction.channel.bulkDelete(messages, true);
            await interaction.editReply(`💥 Nuked ${deleted.size} messages from ${user.tag}.`);
            await sendLog(interaction.client, interaction.guild.id, `💥 **Nuke**: ${interaction.user} nuked ${deleted.size} msgs from ${user.tag}.`);
        } catch (e) {
            await interaction.editReply('❌ Nuke failed.');
        }
    }
};
