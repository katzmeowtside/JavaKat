const { MessageFlags, SlashCommandBuilder, ChannelType } = require('discord.js');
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
        .addBooleanOption(option =>
            option.setName('embed')
                .setDescription('Send as an embed?')
                .setRequired(false)
        ),
    async execute(client, interaction) {
        if (!await isOwner(client, interaction)) {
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
            console.error(error);
            await interaction.reply({ content: `❌ Failed to send message: ${error.message}`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
