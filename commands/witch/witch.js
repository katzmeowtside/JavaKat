const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const tarotData = require('../../data/tarot/thoth_tarot_data.json');

const MAJOR_ARCANA = tarotData["Major Arcana"] || [];
const MINOR_ARCANA = tarotData["Minor Arcana"] || {};
const FULL_DECK = [...MAJOR_ARCANA, ...(MINOR_ARCANA["Cups"]||[]), ...(MINOR_ARCANA["Disks"]||[]), ...(MINOR_ARCANA["Swords"]||[]), ...(MINOR_ARCANA["Wands"]||[])];

function drawCards(count) {
    const shuffled = [...FULL_DECK].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count).map(card => ({
        ...card,
        orientation: Math.random() < 0.5 ? "Upright" : "Reversed"
    }));
}

function getCardName(card) {
    if (card.title && card.title !== "Unknown Title") return card.title;
    if (card.url) return card.url.split('/').filter(p=>p).pop().replace(/-/g, ' ');
    return "Unknown Card";
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('witch')
        .setDescription('Witchcraft tools.')
        .addSubcommand(sub => sub.setName('ground').setDescription('Grounding exercise.'))
        .addSubcommand(sub => sub.setName('sigil').setDescription('Sigil prompt.')
            .addStringOption(o => o.setName('intent').setDescription('Intent').setRequired(false)))
        .addSubcommand(sub => sub.setName('tarot').setDescription('Tarot reading.')
            .addStringOption(o => o.setName('question').setDescription('Question').setRequired(false))
            .addStringOption(o => o.setName('spread').setDescription('Spread').setRequired(false)
                .addChoices({ name: 'Single', value: 'single' }, { name: '3 Card', value: 'spread_3' }, { name: 'Celtic Cross', value: 'celtic_cross' }, { name: 'Yes/No', value: 'yesno' }))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        
        if (subcommand === 'ground') {
            const ex = ["Name 5 things you see", "Name 4 things you feel", "Name 3 things you hear"][Math.floor(Math.random()*3)];
            await interaction.reply(`🜂 Grounding: ${ex}`);
        } else if (subcommand === 'sigil') {
            const intent = interaction.options.getString('intent') || "your intent";
            await interaction.reply(`🜂 **Sigil:** Focus on "${intent}". Remove vowels, combine letters, simplify.`);
        } else if (subcommand === 'tarot') {
            const q = interaction.options.getString('question');
            const spread = interaction.options.getString('spread') || 'yesno';
            
            if (spread === 'yesno') {
                const ans = ["Yes", "No", "Maybe", "Unclear"][Math.floor(Math.random()*4)];
                return interaction.reply(`🜂 **Oracle:** ${ans}`);
            }
            
            const count = spread === 'celtic_cross' ? 10 : (spread === 'spread_3' ? 3 : 1);
            const cards = drawCards(count);
            const embed = new EmbedBuilder().setColor('#9b59b6').setTitle(`🜂 ${spread === 'single' ? 'Single Card' : (spread === 'spread_3' ? 'Three Card' : 'Celtic Cross')}`);
            if (q) embed.setAuthor({ name: `Q: ${q}`, iconURL: interaction.user.displayAvatarURL() });
            
            cards.forEach((c, i) => {
                const name = getCardName(c);
                embed.addFields({ name: `Card ${i+1}`, value: `${name} (${c.orientation})`, inline: true });
            });
            
            await interaction.reply({ embeds: [embed] });
        }
    }
};
