const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
const { JsonStore } = require('../../services/storage/json_store');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setlogchannel')
        .setDescription('Sets the channel where server logs will be sent. MOD/ADMIN only')
        .addChannelOption(option => 
            option.setName('channel')
                .setDescription('The channel to send logs to. Defaults to current channel if not specified.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),
    async execute(interaction) {
        const isUserOwner = await isOwner(interaction.client, interaction);
        const isUserMod = await isServerModOrAdmin(interaction.client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
        const guildId = interaction.guild.id;

        const guildConfig = configStore.get(guildId) || {};
        guildConfig.logging_channel = targetChannel.id;
        configStore.set(guildId, guildConfig);

        await interaction.reply(`✅ Logging channel for this server has been set to ${targetChannel}.`);
    },
};