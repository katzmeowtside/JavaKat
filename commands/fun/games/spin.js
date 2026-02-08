const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('spin')
        .setDescription('Spin the slots.'),

    async execute(interaction) {
        const e = ['🍒','🍋','🍇','🔔','💎','7️⃣'];
        const r = [e[Math.floor(Math.random()*e.length)], e[Math.floor(Math.random()*e.length)], e[Math.floor(Math.random()*e.length)]];
        const win = r[0]===r[1] && r[1]===r[2];
        const embed = new EmbedBuilder().setTitle('🎰 Slots').setDescription(`[ ${r.join(' | ')} ]
${win ? 'WINNER!' : 'Lost.'}`).setColor(win?0xFFD700:0xFF0000);
        await interaction.reply({ embeds: [embed] });
    }
};
