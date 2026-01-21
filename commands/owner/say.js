const { SlashCommandBuilder, ChannelType } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('say')
        .setDescription('Sends a message as the bot. (Owner only)')
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The message to send.')
                .setRequired(true)
        )
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('The channel to send the message to (defaults to current channel).')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),
    async execute(client, interaction) {
        if (!await isOwner(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", ephemeral: true });
        }

        const message = interaction.options.getString('message');
        const channel = interaction.options.getChannel('channel') || interaction.channel;

        try {
            await channel.send(message);
            await interaction.reply({ content: `✅ Sent message to ${channel}.`, ephemeral: true });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: `❌ Failed to send message: ${error.message}`, ephemeral: true });
        }
    },
};
