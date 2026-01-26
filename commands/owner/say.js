const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');
const { logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('say')
        .setDescription('Sends a message as the bot. (DEV only)')
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The message to send.')
                .setRequired(true)
        )
        .addBooleanOption(option =>
            option.setName('embed')
                .setDescription('Send as an embed?')
                .setRequired(false)
        ),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const message = interaction.options.getString('message');
        const channel = interaction.options.getChannel('channel') || interaction.channel;
        const asEmbed = interaction.options.getBoolean('embed') || false;

        try {
            if (asEmbed) {
                await channel.send({ embeds: [{ description: message, color: 0x9b59b6 }] }); // Purple KatBot color
            } else {
                await channel.send(message);
            }
            await interaction.reply({ content: `✅ Sent message to ${channel}.`, flags: [MessageFlags.Ephemeral] });
        } catch (error) {
            logError(error, `Say Error | User: ${interaction.user.tag} (${interaction.user.id})`);
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.reply({ content: `❌ Failed to send message: ${error.message}`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
