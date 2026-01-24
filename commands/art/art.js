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
                .setDescription('Generate images with the new Imagen 4.0')
                .addStringOption(option => option.setName('prompt').setDescription('The prompt for the image.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('batch')
                .setDescription('Make multiple images! (Max 2/req, 5/week. Donate to increase limits. Link in /aboutdev)')
                .addIntegerOption(option => option.setName('count').setDescription('Number of images to generate (max 2).').setRequired(true))
                .addStringOption(option => option.setName('prompt').setDescription('The prompt for the images.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edit images using img2img')
                .addAttachmentOption(option => option.setName('image').setDescription('The image to edit.').setRequired(true))
                .addStringOption(option => option.setName('prompt').setDescription('The edit prompt.').setRequired(true))
                .addIntegerOption(option => option.setName('level').setDescription('Edit level (1-10).').setRequired(false))
        ),

    async execute(client, interaction) {
        if (!genAIImageClient) {
            return interaction.reply({ content: 'The Google/Gemini API key (Paid Tier) is missing. Art generation is disabled.', flags: [MessageFlags.Ephemeral] });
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
            const count = interaction.options.getInteger('count');
            const prompt = interaction.options.getString('prompt');

            if (count < 1 || count > 2) {
                return interaction.reply({ content: 'Batch count must be between 1 and 2.', flags: [MessageFlags.Ephemeral] });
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
            const imageAttachment = interaction.options.getAttachment('image');
            const prompt = interaction.options.getString('prompt');
            const level = interaction.options.getInteger('level') || 1;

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