const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder().setName('aboutdev').setDescription('Developer info.'),
    async execute(interaction) {
        const bio = `Kat is an independent developer focused on building personality-driven AI systems. She created KatBot as an ongoing experiment in autonomy, memory, and human-like interaction.

Her work centers on automation, voice integration, and multi-agent design, with an emphasis on making AI feel responsive, adaptive, and alive rather than scripted.

Kat approaches development with a hands-on, systems-level mindset. If something can be optimized, self-hosted, or pushed beyond its default limits, she’s already testing it.`;

        const embed = new EmbedBuilder()
            .setTitle('🐱 About the Developer')
            .setAuthor({ name: 'Kat', iconURL: interaction.client.user.displayAvatarURL() })
            .setDescription(`**Developer:** <@1429887737053581474>\n\n${bio}`)
            .setColor(0x000000)
            .addFields({ name: '🌐 Website', value: 'https://feedthekat.lol' })
            .setFooter({ text: 'Driven by curiosity and code.' });
            
        await interaction.reply({ embeds: [embed] });
    }
};
