const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('joust')
        .setDescription('Play Dumpster Joust against the bot.'),

    async execute(interaction) {
        const weapons = [
            { label: 'Rusty Pipe', value: 'pipe', emoji: '🔧' },
            { label: 'Banana Peel', value: 'banana', emoji: '🍌' },
            { label: 'Dead Fish', value: 'fish', emoji: '🐟' },
            { label: 'Trash Lid', value: 'lid', emoji: '🛡️' }
        ];
        const embed = new EmbedBuilder().setTitle('🗑️ Dumpster Joust').setColor(0x8B4513).setDescription("Choose your weapon!");
        const menu = new StringSelectMenuBuilder().setCustomId('joust').addOptions(weapons.map(w => new StringSelectMenuOptionBuilder().setLabel(w.label).setValue(w.value).setEmoji(w.emoji)));
        const res = await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)], flags: [MessageFlags.Ephemeral] });
        
        const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 60000 });
        col.on('collect', async i => {
            const pW = weapons.find(w => w.value === i.values[0]);
            const bW = weapons[Math.floor(Math.random()*weapons.length)];
            const pR = Math.random();
            const win = pR > 0.5 ? 'player' : 'bot';
            
            const resEmbed = new EmbedBuilder()
                .setTitle(win === 'player' ? 'Victory!' : 'Defeat!')
                .setDescription(`You used **${pW.label}**. Bot used **${bW.label}**.
${win==='player' ? 'You knocked him into the trash!' : 'You got launched out of your cart!'}`)
                .setColor(win==='player' ? 0x00FF00 : 0xFF0000);
            await i.update({ embeds: [resEmbed], components: [] });
        });
    }
};
