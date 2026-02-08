const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ComponentType, MessageFlags } = require('discord.js');
const path = require('path');
const { genAIImageClient } = require('../../services/Google/client');
const { generateImageFileService } = require('../../services/Google/genai_images');
const { get_image_model } = require('../../services/ai/engine');
const { checkPaywall, recordUsage, getUserCapabilities } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');
const { InspirePromptGen } = require('../../services/inspire/prompt_gen.js');

const IMAGE_MODEL = get_image_model();
const inspireGen = new InspirePromptGen(path.join(__dirname, '..', '..', 'data', 'inspire', 'state.json'));

module.exports = {
    data: new SlashCommandBuilder()
        .setName('art')
        .setDescription('Art Studio Hub: Generate, Edit, Inspire.'),

    async execute(interaction) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder().setCustomId('art_gen').setLabel('Generate').setStyle(ButtonStyle.Primary).setEmoji('🎨'),
                new ButtonBuilder().setCustomId('art_edit').setLabel('Edit').setStyle(ButtonStyle.Secondary).setEmoji('✏️'),
                new ButtonBuilder().setCustomId('art_inspire').setLabel('Inspire').setStyle(ButtonStyle.Success).setEmoji('💡')
            );

        const response = await interaction.reply({ 
            content: "Welcome to the Art Studio! Choose an action:", 
            components: [row], 
            flags: [MessageFlags.Ephemeral] 
        });

        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });

        collector.on('collect', async i => {
            if (i.customId === 'art_gen') {
                const modal = new ModalBuilder().setCustomId('art_gen_modal').setTitle('Generate Art');
                const input = new TextInputBuilder().setCustomId('prompt').setLabel("Prompt").setStyle(TextInputStyle.Paragraph).setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await i.showModal(modal);
                
                // Handle modal submit
                try {
                    const submit = await i.awaitModalSubmit({ time: 300000, filter: s => s.customId === 'art_gen_modal' && s.user.id === i.user.id });
                    const prompt = submit.fields.getTextInputValue('prompt');
                    
                    const [allowed, reason] = await checkPaywall(submit, "art");
                    if (!allowed) return submit.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });

                    await submit.deferReply();
                    try {
                        const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt);
                        recordUsage(submit.user.id, "art");
                        
                        const opts = { content: `**Prompt:** ${prompt}` };
                        if (typeof imgResult === 'string') opts.content += `\n${imgResult}`;
                        else opts.files = [imgResult];
                        
                        await submit.editReply(opts);
                    } catch (e) {
                        logError(e, "Art Hub Generate");
                        await submit.editReply("Generation failed.");
                    }
                } catch (e) {
                    // Timeout or error (modal closed)
                }
            } 
            else if (i.customId === 'art_edit') {
                await i.reply({ content: "⚠️ To edit an image, please use the `/edit` command directly so you can upload your file!", flags: [MessageFlags.Ephemeral] });
            }
            else if (i.customId === 'art_inspire') {
                const target = i.member || i.user;
                const caps = await getUserCapabilities(target);
                // Default to lvl 1 for quick inspire
                const p = inspireGen.uniquePrompt(1);
                await i.reply({ content: `💡 **Idea:** ${p}`, flags: [MessageFlags.Ephemeral] });
            }
        });
    }
};
