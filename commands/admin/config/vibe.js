const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');
const { isServerModOrAdmin } = require('../../../services/permissions/checks');
const { checkPaywall } = require('../../../services/permissions/paywall');
const { JsonStore } = require('../../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

const PERSONALITIES = {
    "default": "The standard KatBot personality: helpful, artistic, and slightly mysterious.",
    "glitch": "More erratic, focused on digital decay and aesthetic errors. Uses more tech-jargon.",
    "aloof": "Cold, distant, and extremely efficient. Minimalist responses.",
    "mystic": "Focuses on symbolism, tarot, and cryptic wisdom.",
    "cat": "Maximum meowing. Very feline-centric perspective."
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vibe')
        .setDescription('Configure personality settings.'),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const guildId = interaction.guild.id;
        
        const getEmbed = () => {
            const conf = configStore.get(guildId) || {};
            const p = conf.personality || "default";
            const desc = conf.custom_prompt ? `Custom: "${conf.custom_prompt}"` : (PERSONALITIES[p] || "Unknown");
            return {
                title: '🎭 Personality Vibe',
                description: `**Current:** ${p}
**Description:** ${desc}`,
                color: 0x9b59b6
            };
        };

        const row1 = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('vibe_select')
                .setPlaceholder('Select Personality Preset')
                .addOptions(Object.keys(PERSONALITIES).map(k => new StringSelectMenuOptionBuilder().setLabel(k.charAt(0).toUpperCase() + k.slice(1)).setValue(k)))
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('vibe_custom').setLabel('Set Custom').setStyle(ButtonStyle.Primary).setEmoji('✨'),
            new ButtonBuilder().setCustomId('vibe_status').setLabel('Refresh Status').setStyle(ButtonStyle.Secondary).setEmoji('🔄')
        );

        const response = await interaction.reply({ 
            embeds: [getEmbed()], 
            components: [row1, row2], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ time: 300000 });

        collector.on('collect', async i => {
            const conf = configStore.get(guildId) || {};

            if (i.customId === 'vibe_select') {
                conf.personality = i.values[0];
                conf.custom_prompt = null;
                configStore.set(guildId, conf);
                await i.update({ embeds: [getEmbed()], components: [row1, row2] });
            }
            else if (i.customId === 'vibe_custom') {
                const modal = new ModalBuilder().setCustomId('vibe_modal').setTitle('Custom Personality');
                const input = new TextInputBuilder()
                    .setCustomId('prompt')
                    .setLabel("System Prompt Instruction")
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
                    .setValue(conf.custom_prompt || "");
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);

                try {
                    const submit = await i.awaitModalSubmit({ time: 60000, filter: s => s.customId === 'vibe_modal' && s.user.id === i.user.id });
                    
                    const [allowed] = await checkPaywall(submit, "detailed_prompts");
                    if (!allowed) return submit.reply({ content: "🛑 Premium only.", flags: [MessageFlags.Ephemeral] });

                    conf.personality = "custom";
                    conf.custom_prompt = submit.fields.getTextInputValue('prompt');
                    configStore.set(guildId, conf);
                    await submit.update({ embeds: [getEmbed()], components: [row1, row2] });
                } catch(e) {}
            }
            else if (i.customId === 'vibe_status') {
                await i.update({ embeds: [getEmbed()] });
            }
        });
    }
};
