const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dm')
        .setDescription('DM a user.')
        .addUserOption(o => o.setName('target_user').setDescription('User').setRequired(true))
        .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const target = interaction.options.getUser('target_user');
        const msg = interaction.options.getString('message');
        try {
            await target.send(msg);
            await interaction.reply({ content: `✅ DM sent to ${target.tag}.`, flags: [MessageFlags.Ephemeral] });
        } catch (e) {
            await interaction.reply({ content: `❌ Failed to DM ${target.tag}.`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
