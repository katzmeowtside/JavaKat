const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dive')
        .setDescription('Go Dumpster Diving for trash treasures.'),

    async execute(interaction) {
        const locs = [{l:'Pizza Alley',v:'pizza',e:'🍕'},{l:'Tech Bin',v:'tech',e:'💻'},{l:'Wizard Tower',v:'magic',e:'🔮'},{l:'Rich House',v:'rich',e:'💎'}];
        const embed = new EmbedBuilder().setTitle('🦝 Dumpster Dive').setColor(0x556B2F).setDescription("Where to dive?");
        const menu = new StringSelectMenuBuilder().setCustomId('dive').addOptions(locs.map(l => new StringSelectMenuOptionBuilder().setLabel(l.l).setValue(l.v).setEmoji(l.e)));
        const res = await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)], flags: [MessageFlags.Ephemeral] });
        
        const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 60000 });
        col.on('collect', async i => {
            const items = ['Old Shoe', 'Half Eaten Taco', 'Shiny Rock', 'Cursed Amulet', 'Gold Coin', 'Rat'];
            const item = items[Math.floor(Math.random()*items.length)];
            const resEmbed = new EmbedBuilder().setTitle('Dive Result').setDescription(`You found: **${item}**!`).setColor(0x00AE86);
            await i.update({ embeds: [resEmbed], components: [] });
        });
    }
};
