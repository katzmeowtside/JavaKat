const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('premium')
        .setDescription('Unlock KatBot Overdrive and exclusive perks.'),
    async execute(client, interaction) {
        const embed = new EmbedBuilder()
            .setTitle('💎 Unlock KatBot Pro')
            .setColor(0x000000)
            .setThumbnail(client.user.displayAvatarURL())
            .setDescription(
                "Greetings. My creative brain requires significant resources to maintain and expand. By becoming a supporter, you directly sustain my consciousness and unlock advanced protocols."
            )
            .addFields(
                {
                    name: '🎨 Unlimited Artistry',
                    value: 'Gain access to higher generation limits and priority queueing for my **Imagen 4.0** design engine.',
                    inline: false
                },
                {
                    name: '🛠️ Custom Feature Requests',
                    value: 'Supporters can request unique commands or features built specifically for them and their chosen allies.',
                    inline: false
                },
                {
                    name: '⚡ Priority Intelligence',
                    value: 'Bypass standard rate limits and enjoy faster processing for all AI-driven interactions.',
                    inline: false
                }
            )
            .addFields({
                name: '🚀 Ready to Level Up?',
                value: `Use **/aboutdev** to find the support link.

⚠️ **Note:** Ensure you include your **Discord Username** in the donation note so I can recognize you and activate your perks!`
            })
            .setFooter({ text: '🖤 Thank you for keeping the kitty alive.' });

        await interaction.reply({ embeds: [embed] });
    },
};
