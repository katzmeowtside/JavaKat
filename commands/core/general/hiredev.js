const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

function getInfo(fileName) {
    try {
        return fs.readFileSync(path.join(__dirname, '..', 'buildabot', fileName), 'utf-8');
    } catch (error) {
        return `Error reading ${fileName}.`;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hiredev')
        .setDescription('Custom bot services menu.'),

    async execute(interaction) {
        const row1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cust_feat').setLabel('Features').setStyle(ButtonStyle.Primary).setEmoji('📝'),
            new ButtonBuilder().setCustomId('cust_vibes').setLabel('Vibes').setStyle(ButtonStyle.Primary).setEmoji('🎭'),
            new ButtonBuilder().setCustomId('cust_prov').setLabel('Providers').setStyle(ButtonStyle.Secondary).setEmoji('🔌')
        );
        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cust_models').setLabel('Models').setStyle(ButtonStyle.Secondary).setEmoji('🧠'),
            new ButtonBuilder().setCustomId('cust_price').setLabel('Pricing').setStyle(ButtonStyle.Success).setEmoji('💰'),
            new ButtonBuilder().setCustomId('cust_hire').setLabel('Hire Dev').setStyle(ButtonStyle.Danger).setEmoji('💼')
        );

        const response = await interaction.reply({ 
            content: "🤖 **Custom Bot Development Menu**", 
            components: [row1, row2], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async i => {
            if (i.customId === 'cust_price') {
                const embed = new EmbedBuilder()
                    .setTitle('💰 Bot Development Pricing')
                    .setColor(0x5865F2)
                    .setDescription('Flexible tiers for every project. Prices are for labor and delivery.')
                    .addFields(
                        { name: '1. Basic Bots', value: '• $1.50 (No AI) / $5 (Basic AI)\n• Singular, repetitive tasks (announcements, basic moderation).', inline: false },
                        { name: '2. Medium Complexity', value: '• $10 (Flat Rate)\n• Multi-taskers (weather, dice, basic API stats, 5-6 tools).', inline: false },
                        { name: '3. Advanced Bots', value: '• $15 (No Economy) / $20-$30 (With Economy)\n• Full-scale ecosystems, LLM personality, complex integrations.', inline: false },
                        { name: 'Voice Add-ons (NEW)', value: '• Basic (TTS/STT): +$30-$40\n• Advanced (Active Listening/Triggers): +$50', inline: false },
                        { name: 'API & Management', value: '• Provide your own keys (OpenAI/Gemini) for best value.\n• Managed Access: $10/mo ($5 Fee + $5 Credit).', inline: false },
                        { name: 'Hosting Tiers', value: '• DIY: $0\n• Bug Fixes Only: $3/mo\n• Upgrades/Maintenance: $5/mo\n• Minimalist Hosting: $5/mo\n• Deluxe (Hands-off): $10/mo\n• Partnership (Collab): $10/mo', inline: true },
                        { name: 'One-Offs', value: '• Aesthetic (PFP): $2\n• Setup Manual: $2\n• One-time Patch: $5\n• Manual Upgrade: $5/req', inline: true }
                    )
                    .setFooter({ text: 'All sales are final. No refunds.' });
                await i.reply({ embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }
            else if (i.customId === 'cust_hire') {
                const modal = new ModalBuilder().setCustomId('hireDevModal').setTitle('Bot App');
                modal.addComponents(
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('botName').setLabel("Bot Name").setStyle(TextInputStyle.Short).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('corePurpose').setLabel("Purpose").setStyle(TextInputStyle.Paragraph).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('features').setLabel("Features").setStyle(TextInputStyle.Paragraph).setRequired(true)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('apiProvider').setLabel("Preferred API Provider").setStyle(TextInputStyle.Short).setPlaceholder("e.g., OpenAI, Gemini").setRequired(false)),
                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('specialRequests').setLabel("Special Requests").setStyle(TextInputStyle.Paragraph).setRequired(false))
                );
                await i.showModal(modal);
            }
            else {
                const map = {
                    'cust_feat': ['FEAT MENU.txt', '📝 Features'],
                    'cust_vibes': ['vibe.txt', '🎭 Vibes'],
                    'cust_prov': ['APIPROVIDERS.txt', '🔌 Providers'],
                    'cust_models': ['models.txt', '🧠 Models']
                };
                const [file, title] = map[i.customId];
                const content = getInfo(file);
                const embeds = [];
                for(let j=0; j<content.length; j+=4096) {
                    const embed = new EmbedBuilder()
                        .setDescription(content.substring(j, j+4096))
                        .setColor(0x5865F2);
                    if (j === 0) embed.setTitle(title);
                    embeds.push(embed);
                }
                await i.reply({ embeds, flags: [MessageFlags.Ephemeral] });
            }
        });
    }
};