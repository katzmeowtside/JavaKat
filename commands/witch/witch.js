const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags, EmbedBuilder } = require('discord.js');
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
        .setDescription('Witchcraft tools hub.'),

    async execute(interaction) {
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('witch_ground').setLabel('Grounding').setStyle(ButtonStyle.Success).setEmoji('🌿'),
            new ButtonBuilder().setCustomId('witch_sigil').setLabel('Sigil').setStyle(ButtonStyle.Primary).setEmoji('✍️'),
            new ButtonBuilder().setCustomId('witch_tarot').setLabel('Tarot').setStyle(ButtonStyle.Secondary).setEmoji('🃏')
        );

        const response = await interaction.reply({ 
            content: "🔮 **Witch's Altar**", 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'witch_ground') {
                const ex = ["Name 5 things you see", "Name 4 things you feel", "Name 3 things you hear"][Math.floor(Math.random()*3)];
                await i.reply({ content: `🜂 **Grounding:** ${ex}`, flags: [MessageFlags.Ephemeral] });
            }
            else if (i.customId === 'witch_sigil') {
                const modal = new ModalBuilder().setCustomId('sigil_modal').setTitle('Create Sigil');
                const input = new TextInputBuilder().setCustomId('intent').setLabel("Intent").setStyle(TextInputStyle.Short).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);
                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'sigil_modal' && s.user.id === i.user.id });
                    const intent = submit.fields.getTextInputValue('intent');
                    const simplified = intent.toUpperCase().replace(/[AEIOU ]/g, '');
                    const unique = [...new Set(simplified.split(''))].join('');
                    await submit.reply({ content: `🜂 **Sigil Guide:**\nIntent: "${intent}"\nConsonants: ${simplified}\nUnique: **${unique}**\n\n*Combine these letters into a symbol.*`, flags: [MessageFlags.Ephemeral] });
                } catch(e) {}
            }
            else if (i.customId === 'witch_tarot') {
                const rowS = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('tarot_spread').setPlaceholder('Select Spread').addOptions(
                        { label: 'Single Card', value: 'single' },
                        { label: 'Three Card', value: 'spread_3' },
                        { label: 'Celtic Cross', value: 'celtic_cross' },
                        { label: 'Yes/No Oracle', value: 'yesno' }
                    )
                );
                const msg = await i.reply({ content: "Select Spread:", components: [rowS], flags: [MessageFlags.Ephemeral], fetchReply: true });
                
                try {
                    const spreadSubmit = await msg.awaitMessageComponent({ componentType: ComponentType.StringSelect, time: 60000 });
                    const spread = spreadSubmit.values[0];
                    
                    const modal = new ModalBuilder().setCustomId('tarot_q_modal').setTitle('Tarot Question');
                    const input = new TextInputBuilder().setCustomId('question').setLabel("Question (Optional)").setStyle(TextInputStyle.Short).setRequired(false);
                    modal.addComponents(new ActionRowBuilder().addComponents(input));
                    await spreadSubmit.showModal(modal);
                    
                    const qSubmit = await spreadSubmit.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'tarot_q_modal' && s.user.id === i.user.id });
                    const q = qSubmit.fields.getTextInputValue('question');

                    if (spread === 'yesno') {
                        const ans = ["Yes", "No", "Maybe", "Unclear"][Math.floor(Math.random()*4)];
                        await qSubmit.reply({ content: `🜂 **Oracle:** ${ans}\nQ: ${q || "None"}`, flags: [MessageFlags.Ephemeral] });
                        return;
                    }

                    const count = spread === 'celtic_cross' ? 10 : (spread === 'spread_3' ? 3 : 1);
                    const cards = drawCards(count);
                    const embed = new EmbedBuilder().setColor('#9b59b6').setTitle(`🜂 ${spread === 'single' ? 'Single Card' : (spread === 'spread_3' ? 'Three Card' : 'Celtic Cross')}`);
                    if (q) embed.setAuthor({ name: `Q: ${q}`, iconURL: interaction.user.displayAvatarURL() });
                    
                    cards.forEach((c, i) => {
                        const name = getCardName(c);
                        embed.addFields({ name: `Card ${i+1}`, value: `${name} (${c.orientation})`, inline: true });
                    });
                    
                    await qSubmit.reply({ embeds: [embed], flags: [MessageFlags.Ephemeral] });

                } catch(e) {}
            }
        });
    }
};