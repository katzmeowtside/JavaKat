const { MessageFlags, SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const { genAIImageClient } = require('../../services/Google/client');
const { generateImageFileService } = require('../../services/Google/genai_images');
const { get_image_model } = require('../../services/ai/engine');
const { checkPaywall, recordUsage } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');
const axios = require('axios');
const { Buffer } = require('node:buffer');

const IMAGE_MODEL = get_image_model();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('art')
        .setDescription('Commands for generating and editing images.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('generate')
                .setDescription('Generates an image based on the provided prompt.')
                .addStringOption(option => option.setName('prompt').setDescription('The prompt for the image.').setRequired(true))
                .addIntegerOption(option => 
                    option.setName('count')
                        .setDescription('Number of images (Max 2 for free).')
                        .setRequired(false)
                        .setMinValue(1)
                        .setMaxValue(4)) // Hard max of 4, but logic handles permission
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edits an image based on a prompt.')
                .addStringOption(option => option.setName('prompt').setDescription('The edit prompt.').setRequired(true))
                .addIntegerOption(option => 
                    option.setName('intensity')
                        .setDescription('Edit intensity (1-10).')
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(10))
                .addAttachmentOption(option => option.setName('image').setDescription('The image to edit.').setRequired(false))
        ),

    async execute(interaction) {
        if (!genAIImageClient) {
            return interaction.reply({ content: 'The Google/Gemini API key is missing. Art generation is disabled.', flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'generate') {
            const prompt = interaction.options.getString('prompt');
            let count = interaction.options.getInteger('count') || 1;
            
            // Permission Checks
            const [allowedArt, reasonArt] = await checkPaywall(interaction, "art");
            if (!allowedArt) {
                return interaction.reply({ content: `🛑 ${reasonArt}`, flags: [MessageFlags.Ephemeral] });
            }

            if (prompt.length > 400) {
                const [allowedDetailed, reasonDetailed] = await checkPaywall(interaction, "detailed_prompts");
                if (!allowedDetailed) {
                    return interaction.reply({ content: `🛑 ${reasonDetailed}`, flags: [MessageFlags.Ephemeral] });
                }
            }

            // Batch Permission Check
            if (count > 2) {
                 const [allowedBatch, reasonBatch] = await checkPaywall(interaction, "art_batch", { count: count });
                 if (!allowedBatch) {
                     return interaction.reply({ content: `🛑 ${reasonBatch} (Max 2 for free tier)`, flags: [MessageFlags.Ephemeral] });
                 }
            }

            // If count > 1, verify we can do batch at all (even 2 images)
            if (count > 1) {
                const [allowed, reason] = await checkPaywall(interaction, "art_batch", { count: count });
                if (!allowed) {
                    // Fallback to 1 if batch not allowed? No, strict fail.
                    return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
                }
            }

            await interaction.deferReply();

            // Loop for generation
            for (let i = 0; i < count; i++) {
                try {
                    const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt);
                    
                    if (count > 1) {
                        recordUsage(interaction.user.id, "art_batch");
                    } else {
                        recordUsage(interaction.user.id, "art");
                    }

                    const messageContent = count > 1 
                        ? `**Image ${i + 1}/${count}:** ${prompt}` 
                        : `**Prompt:** ${prompt}`;

                    const messageOptions = { content: messageContent };
                    if (typeof imgResult === 'string') {
                         messageOptions.content += `\n${imgResult}`;
                    } else {
                         messageOptions.files = [imgResult];
                    }

                    if (i === 0) {
                        await interaction.editReply(messageOptions);
                    } else {
                        await interaction.followUp(messageOptions);
                    }

                } catch (e) {
                    logError(e, "Art generation failed");
                    const errorMsg = `❌ Generation failed: ${e.message}`;
                    if (i === 0) {
                        await interaction.editReply({ content: errorMsg });
                    } else {
                        await interaction.followUp({ content: errorMsg });
                    }
                }
            }

        } else if (subcommand === 'edit') {
            let imageAttachment = interaction.options.getAttachment('image');
            const prompt = interaction.options.getString('prompt');
            const level = interaction.options.getInteger('intensity');

            if (!imageAttachment) {
                return interaction.reply({ content: 'Please provide an image to edit.', flags: [MessageFlags.Ephemeral] });
            }

            const [allowed, reason] = await checkPaywall(interaction, "art_edit", { edit_level: level });
            if (!allowed) {
                return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
            }

            if (!imageAttachment.contentType || !imageAttachment.contentType.startsWith('image/')) {
                return interaction.reply({ content: 'Please attach a valid image file.', flags: [MessageFlags.Ephemeral] });
            }

            await interaction.deferReply();

            try {
                // Fetch the image from the URL
                const response = await axios.get(imageAttachment.url, { responseType: 'arraybuffer' });
                const imageBuffer = Buffer.from(response.data);
                
                let finalPrompt = prompt;
                if (level > 5) {
                    finalPrompt += " (high detail, precision edit)";
                }

                const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, finalPrompt, imageBuffer);

                recordUsage(interaction.user.id, "art");
                if (level >= 7 && level <= 10) {
                    recordUsage(interaction.user.id, "high_edit");
                }

                if (typeof imgResult === 'string') {
                    await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}\n${imgResult}` });
                } else {
                    await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}`, files: [imgResult] });
                }

            } catch (e) {
                 logError(e, "Art edit failed");
                 await interaction.editReply({ content: `❌ Art edit failed: 
${e.name}: ${e.message}
` });
            }
        }
    },
};