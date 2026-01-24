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
        .addSubcommandGroup(group =>
            group
                .setName('art')
                .setDescription('Art generation and editing tools.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('generate')
                        .setDescription('Generates an image based on the provided prompt.')
                        .addStringOption(option => option.setName('prompt').setDescription('The prompt for the image.').setRequired(true))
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
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('batch')
                        .setDescription('Generates multiple images at once.')
                        .addStringOption(option => option.setName('prompt').setDescription('The prompt for the images.').setRequired(true))
                        .addIntegerOption(option => 
                            option.setName('amount')
                                .setDescription('Number of images (Max 2 for free).')
                                .setRequired(true))
                )
        ),

    async execute(client, interaction) {
        if (!genAIImageClient) {
            return interaction.reply({ content: 'The Google/Gemini API key is missing. Art generation is disabled.', flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'generate') {
            const prompt = interaction.options.getString('prompt');
            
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

            await interaction.deferReply();

            try {
                const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt);
                recordUsage(interaction.user.id, "art");
                
                if (typeof imgResult === 'string') {
                    await interaction.editReply({ content: `**Prompt:** ${prompt}\n${imgResult}` });
                } else {
                    await interaction.editReply({ content: `**Prompt:** ${prompt}`, files: [imgResult] });
                }
            } catch (e) {
                logError(e, "Art generation failed");
                await interaction.editReply({ content: `❌ Art generation failed: 
**Name:** ${e.name}
**Message:** ${e.message}
` });
            }

        } else if (subcommand === 'batch') {
            const count = interaction.options.getInteger('amount');
            const prompt = interaction.options.getString('prompt');

            if (count < 1 || count > 2) {
                // Check if paid for more? For now keeping it max 2 as per instruction unless I check paid status
                const [allowedBatch, reasonBatch] = await checkPaywall(interaction, "art_batch", { count: count });
                if (!allowedBatch) {
                    return interaction.reply({ content: `🛑 ${reasonBatch} (Max 2 for free tier)`, flags: [MessageFlags.Ephemeral] });
                }
            }

            const [allowed, reason] = await checkPaywall(interaction, "art_batch", { count: count });
            if (!allowed) {
                return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
            }

            await interaction.reply(`🎨 Starting batch generation of ${count} images...`);
            
            for (let i = 0; i < count; i++) {
                try {
                    const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt);
                    recordUsage(interaction.user.id, "art_batch");
                    
                    if (typeof imgResult === 'string') {
                        await interaction.channel.send({ content: `**Batch ${i + 1}/${count}:** ${prompt}\n${imgResult}` });
                    } else {
                        await interaction.channel.send({ content: `**Batch ${i + 1}/${count}:** ${prompt}`, files: [imgResult] });
                    }
                } catch (e) {
                    await interaction.channel.send({ content: `❌ Batch item ${i + 1} failed: 
${e.name}: ${e.message}
` });
                }
            }

        } else if (subcommand === 'edit') {
            let imageAttachment = interaction.options.getAttachment('image');
            const prompt = interaction.options.getString('prompt');
            const level = interaction.options.getInteger('intensity');

            if (!imageAttachment) {
                // Try to find last image in channel if not provided? 
                // The prompt says "Req [prompt] [intensity 1-10]" but doesn't mention image being optional.
                // However, SlashCommandBuilder allows optional.
                // If not provided, we should probably error or fetch last.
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

                // Use the same service but with image input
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
