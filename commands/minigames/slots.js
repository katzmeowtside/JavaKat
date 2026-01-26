const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('slots')
        .setDescription('Play the emoji slot machine!'),
    async execute(interaction) {
        const emojis = ['🍒', '🍋', '🍇', '🍉', '🔔', '💎', '7️⃣'];
        
        // Spin logic
        const row1 = [
            emojis[Math.floor(Math.random() * emojis.length)],
            emojis[Math.floor(Math.random() * emojis.length)],
            emojis[Math.floor(Math.random() * emojis.length)]
        ];

        // Check for win
        const isWin = row1[0] === row1[1] && row1[1] === row1[2];
        const isJackpot = isWin && row1[0] === '7️⃣';

        let resultText = "Better luck next time!";
        let color = 0xFF0000; // Red for loss

        if (isJackpot) {
            resultText = "🎉 **JACKPOT!** 🎉 You won the grand prize!";
            color = 0xFFD700; // Gold
        } else if (isWin) {
            resultText = "✨ **WINNER!** ✨ Nice spin!";
            color = 0x00FF00; // Green
        } else if (row1[0] === row1[1] || row1[1] === row1[2] || row1[0] === row1[2]) {
             resultText = "So close! Two of a kind.";
             color = 0xFFFF00; // Yellow
        }

        const embed = new EmbedBuilder()
            .setTitle('🎰 JavaKat Slots 🎰')
            .setDescription(`
            **[ ${row1[0]} | ${row1[1]} | ${row1[2]} ]**
            
            ${resultText}
            `)
            .setColor(color)
            .setFooter({ text: 'No refunds on tokens inserted.' });

        await interaction.reply({ embeds: [embed] });
    },
};
