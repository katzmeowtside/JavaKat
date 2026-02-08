const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder().setName('aboutdev').setDescription('Developer info.'),
    async execute(interaction) {
        const embed = new EmbedBuilder().setTitle('🐱 About').setDescription('Dev: <@1429887737053581474>').setColor(0x000000);
        await interaction.reply({ embeds: [embed] });
    }
};
