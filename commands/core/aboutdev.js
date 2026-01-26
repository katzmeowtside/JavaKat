const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('aboutdev')
        .setDescription('Information about the developer of KatBot.'),
    async execute(interaction) {
        const devId = '1429887737053581474';
        const embed = new EmbedBuilder()
            .setTitle('🐱 About the Developer')
            .setColor(0x000000) // Black base
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setDescription(
                `**Bio:**\nMarried 33 y/o Crust Punk kat that hisses louder than your band. Dev for KatBot. Can make you a custom bot for cheap. May also host for a small monthly fee. Also...Don't trust Walter White.`
            )
            .addFields(
                { name: '👤 Developer', value: `<@${devId}> (\`tr4sh0raclek4t\`)`, inline: true },
                { name: '🏠 Main Server', value: '[●○〖U̷n̷s̷t̷a̷b̷l̷e̷ ̷D̷i̷f̷f̷u̷s̷i̷o̷n̷〗○●](https://discord.gg/aEfztgWW)', inline: true },
                { name: '💰 Support the Dev', value: '[CashApp](https://cash.app/$katzmeowtside) | [Venmo](https://www.venmo.com/u/tr4sh0raclek4t)', inline: false }
            )
            .addFields({ 
                name: '🎁 Supporter/Premium Perks', 
                value: '⚠️ **IMPORTANT:** When donating, please include your **Discord Username** in the payment note so I can manually unlock your premium perks!' 
            })
            .setFooter({ text: 'DM the Dev if you want your own version of chaos to do anything your server needs. 😈' });

        await interaction.reply({ embeds: [embed] });
    },
};
