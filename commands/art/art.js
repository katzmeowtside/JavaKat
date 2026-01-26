const { MessageFlags, SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const path = require('path');
const axios = require('axios');
const { Buffer } = require('node:buffer');

// Services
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
        .setDescription('Generate images and get inspiration.')
        .addSubcommand(sub =>
            sub.setName('generate').setDescription('Generate an image.')
               .addStringOption(o => o.setName('prompt').setDescription('Prompt').setRequired(true))
               .addIntegerOption(o => o.setName('count').setDescription('Amount (max 2 free)').setRequired(false).setMinValue(1).setMaxValue(4))
        )
        .addSubcommand(sub =>
            sub.setName('edit').setDescription('Edit an image.')
               .addStringOption(o => o.setName('prompt').setDescription('Edit prompt').setRequired(true))
               .addIntegerOption(o => o.setName('intensity').setDescription('Intensity').setRequired(true).setMinValue(1).setMaxValue(10))
               .addAttachmentOption(o => o.setName('image').setDescription('Image to edit').setRequired(false))
        )
        .addSubcommand(sub =>
            sub.setName('inspire').setDescription('Get a random prompt idea.')
               .addStringOption(o => o.setName('detail').setDescription('Detail level').setRequired(false)
                   .addChoices({ name: 'Low', value: '1' }, { name: 'Medium', value: '2' }, { name: 'High', value: '3' }))
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'generate') {
            const prompt = interaction.options.getString('prompt');
            let count = interaction.options.getInteger('count') || 1;
            
            const [allowedArt, reasonArt] = await checkPaywall(interaction, "art");
            if (!allowedArt) return interaction.reply({ content: `🛑 ${reasonArt}`, flags: [MessageFlags.Ephemeral] });

            if (count > 1) {
                const [allowed, reason] = await checkPaywall(interaction, "art_batch", { count: count });
                if (!allowed) return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
            }

            await interaction.deferReply();

            for (let i = 0; i < count; i++) {
                try {
                    const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt);
                    recordUsage(interaction.user.id, count > 1 ? "art_batch" : "art");

                    const messageOptions = { content: count > 1 ? `**Image ${i + 1}/${count}:** ${prompt}` : `**Prompt:** ${prompt}` };
                    if (typeof imgResult === 'string') messageOptions.content += `\n${imgResult}`;
                    else messageOptions.files = [imgResult];

                    if (i === 0) await interaction.editReply(messageOptions);
                    else await interaction.followUp(messageOptions);

                } catch (e) {
                    logError(e, "Art generation failed");
                    const errorMsg = `❌ Generation failed: ${e.message}`;
                    if (i === 0) await interaction.editReply({ content: errorMsg });
                    else await interaction.followUp({ content: errorMsg });
                }
            }
        } else if (subcommand === 'edit') {
            let imageAttachment = interaction.options.getAttachment('image');
            const prompt = interaction.options.getString('prompt');
            const level = interaction.options.getInteger('intensity');

            if (!imageAttachment) return interaction.reply({ content: 'Please provide an image to edit.', flags: [MessageFlags.Ephemeral] });

            const [allowed, reason] = await checkPaywall(interaction, "art_edit", { edit_level: level });
            if (!allowed) return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
            
            await interaction.deferReply();

            try {
                const response = await axios.get(imageAttachment.url, { responseType: 'arraybuffer' });
                const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt, Buffer.from(response.data));
                recordUsage(interaction.user.id, "art");

                if (typeof imgResult === 'string') await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}\n${imgResult}` });
                else await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}`, files: [imgResult] });

            } catch (e) {
                 logError(e, "Art edit failed");
                 await interaction.editReply({ content: `❌ Art edit failed: ${e.name}: ${e.message}` });
            }
        } else if (subcommand === 'inspire') {
            const target = interaction.member || interaction.user;
            const caps = await getUserCapabilities(target);
            let lvl = parseInt(interaction.options.getString('detail') || '1');
            
            if (lvl === 3 && !caps.features.has("detailed_prompts") && !caps.is_creator) {
                return interaction.reply({ content: "Premium required for high detail.", flags: [MessageFlags.Ephemeral] });
            }
            
            const p = inspireGen.uniquePrompt(lvl);
            await interaction.reply(p);
        }
    },
};