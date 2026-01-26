const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shutdown')
        .setDescription('Shuts down the bot. (DEV only)'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        await interaction.reply("Shutting down.");
        interaction.client.destroy();
        process.exit(0);
    },
};
