const { MessageFlags, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('servers')
        .setDescription('Lists all servers the bot is in. (DEV only)'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const guilds = interaction.client.guilds.cache.map(guild => ({
            name: guild.name,
            id: guild.id,
            memberCount: guild.memberCount
        }));

        if (guilds.length === 0) {
            return interaction.reply({ content: "The bot is not in any servers.", flags: [MessageFlags.Ephemeral] });
        }

        const embed = new EmbedBuilder()
            .setTitle(`Servers (${guilds.length})`)
            .setColor(0x00AE86);

        // Sort by member count descending
        guilds.sort((a, b) => b.memberCount - a.memberCount);

        let description = guilds.map(g => `• **${g.name}** \`${g.id}\` (${g.memberCount} members)`).join('\n');

        if (description.length > 4000) {
            description = description.substring(0, 3997) + '...';
        }

        embed.setDescription(description);

        await interaction.reply({ embeds: [embed], flags: [MessageFlags.Ephemeral] });
    },
};
