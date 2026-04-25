const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { DateTime } = require('luxon');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('time')
        .setDescription('Check the current time in various zones or a specific one.')
        .addStringOption(option =>
            option.setName('timezone')
                .setDescription('Specific timezone (e.g., America/New_York, Europe/London, Asia/Tokyo)')
                .setRequired(false)),

    async execute(interaction) {
        const timezone = interaction.options.getString('timezone');
        const now = DateTime.now();

        if (timezone) {
            try {
                const zonedTime = now.setZone(timezone);
                if (!zonedTime.isValid) {
                    return interaction.reply({ content: `❌ Invalid timezone: \`${timezone}\`. Please use format like \`America/New_York\`.`, ephemeral: true });
                }

                const embed = new EmbedBuilder()
                    .setColor(0x5865F2)
                    .setTitle(`🕒 Time in ${timezone}`)
                    .setDescription(`**${zonedTime.toFormat('ffff')}**`)
                    .addFields(
                        { name: 'Offset', value: zonedTime.offsetNameShort, inline: true },
                        { name: 'Relative to UTC', value: zonedTime.toFormat('ZZZZ'), inline: true }
                    )
                    .setTimestamp();

                return interaction.reply({ embeds: [embed] });
            } catch (e) {
                return interaction.reply({ content: `❌ Error fetching time for \`${timezone}\`.`, ephemeral: true });
            }
        }

        // Default: Show a few major timezones
        const zones = [
            { name: 'UTC', zone: 'UTC' },
            { name: 'New York (ET)', zone: 'America/New_York' },
            { name: 'London (GMT/BST)', zone: 'Europe/London' },
            { name: 'Tokyo (JST)', zone: 'Asia/Tokyo' },
            { name: 'Sydney (AEST)', zone: 'Australia/Sydney' }
        ];

        const embed = new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle('🌍 Global Time')
            .setTimestamp();

        zones.forEach(z => {
            const time = now.setZone(z.zone);
            embed.addFields({ name: z.name, value: time.toFormat('t (ZZZZ)'), inline: true });
        });

        await interaction.reply({ embeds: [embed] });
    },
};
