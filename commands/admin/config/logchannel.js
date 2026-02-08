const { SlashCommandBuilder, MessageFlags, ChannelType } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { JsonStore } = require('../../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('logchannel')
        .setDescription('Set logging channel.')
        .addChannelOption(o => o.setName('channel').setDescription('Channel').addChannelTypes(ChannelType.GuildText).setRequired(false)),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const channel = interaction.options.getChannel('channel') || interaction.channel;
        const guildId = interaction.guild.id;
        const conf = configStore.get(guildId) || {};
        conf.logging_channel = channel.id;
        configStore.set(guildId, conf);
        await interaction.reply(`✅ Logging channel set to ${channel}.`);
    }
};
