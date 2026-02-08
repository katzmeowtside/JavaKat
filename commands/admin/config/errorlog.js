const { SlashCommandBuilder, MessageFlags, ChannelType } = require('discord.js');
const { isOwner } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const botSettings = new JsonStore('bot_settings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('errorlog')
        .setDescription('Set error log channel (Owner only).')
        .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false)),

    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Developer only.", flags: [MessageFlags.Ephemeral] });
        }

        const channel = interaction.options.getChannel('channel') || interaction.channel;
        const set = botSettings.get('config') || {};
        set.error_log_channel = channel.id;
        botSettings.set('config', set);
        await interaction.reply({ content: `✅ Error log channel set to ${channel}.`, flags: [MessageFlags.Ephemeral] });
    }
};
