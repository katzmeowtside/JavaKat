const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder().setName('feedthekat').setDescription('Support the dev for perks.'),
    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setTitle('💎 Feed The Kat')
            .setDescription('Support the development of KatBot and unlock exclusive perks!\n\n**CashApp:** https://cash.app/$katzmeowtside\n\n⚠️ **Important:** Please include your **Discord Username** in the payment note so I know who to grant premium perks to!')
            .setColor(0x00FF00)
            .setFooter({ text: 'Thank you for your support! mrow~' });
        await interaction.reply({ embeds: [embed] });
    }
};
