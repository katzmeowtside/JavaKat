const { MessageFlags, SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Lists all available commands.'),
    async execute(client, interaction) {
        // This is a placeholder. We will expand this later to dynamically list all commands.
        await interaction.reply('This is the help command. It will be updated to list all commands.');
    },
};
