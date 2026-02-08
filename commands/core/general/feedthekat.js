const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder().setName('feedthekat').setDescription('Support the dev for perks.'),
    async execute(interaction) {
        const embed = new EmbedBuilder().setTitle('💎 Feed The Kat').setDescription('Support the dev for perks.').setColor(0x000000);
        await interaction.reply({ embeds: [embed] });
    }
};
