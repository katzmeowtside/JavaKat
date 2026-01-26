const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
const { JsonStore } = require('../../services/storage/json_store');
const { isOwner } = require('../../services/permissions/checks');

const botSettings = new JsonStore('bot_settings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seterrorchannel')
        .setDescription('Sets the global pager channel for system errors. (DEV only)')
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('The channel to send errors to.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

        const settings = botSettings.get('config') || {};
        settings.error_log_channel = targetChannel.id;
        botSettings.set('config', settings);

        await interaction.reply({ content: `✅ **Global Error Pager** has been set to ${targetChannel}. I'll snitch on all system errors here now.`, flags: [MessageFlags.Ephemeral] });
    },
};
