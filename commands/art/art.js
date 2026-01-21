const { MessageFlags, SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const { openaiClient } = require('../../services/OpenAI/client');
const { generateImageFileService } = require('../../services/OpenAI/openai_images');
const { get_image_model } = require('../../services/ai/engine');
const { checkPaywall, recordUsage } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');
const axios = require('axios'); // For fetching image attachments
const { Buffer } = require('node:buffer');
const OpenAI = require('openai');

const IMAGE_MODEL = get_image_model();
const EDIT_MODEL = "gpt-image-1-mini"; // Use the mini model for edits too

module.exports = {
    data: new SlashCommandBuilder()
        .setName('art')
        .setDescription('Commands for generating and editing images.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('generate')
                .setDescription('Generates an image based on the provided prompt.')
                .addStringOption(option => option.setName('prompt').setDescription('The prompt for the image.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('batch')
                .setDescription('Generates multiple images at once. (Requires scrapyard 🛠️)')
                .addIntegerOption(option => option.setName('count').setDescription('Number of images to generate (max 4).').setRequired(true))
                .addStringOption(option => option.setName('prompt').setDescription('The prompt for the images.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edits an image based on a prompt.')
                .addAttachmentOption(option => option.setName('image').setDescription('The image to edit.').setRequired(true))
                .addStringOption(option => option.setName('prompt').setDescription('The edit prompt.').setRequired(true))
                .addIntegerOption(option => option.setName('level').setDescription('Edit level (1-10).').setRequired(false))
        ),

    async execute(client, interaction) {
        if (!openaiClient) {
            return interaction.reply({ content: 'The OpenAI API key is missing. This command is disabled.', flags: [MessageFlags.Ephemeral] });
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
                const imgResult = await generateImageFileService(openaiClient, IMAGE_MODEL, prompt);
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
**Stack:**
\`\`\`
${e.stack}
\`\`\`
` });
            }

        } else if (subcommand === 'batch') {
            const count = interaction.options.getInteger('count');
            const prompt = interaction.options.getString('prompt');

            const [allowedFeature, reasonFeature] = await checkPaywall(interaction, "creator_features"); // 'scrapyard' in config
            if (!allowedFeature) {
                return interaction.reply({ content: `🛑 ${reasonFeature}`, flags: [MessageFlags.Ephemeral] });
            }

            if (count < 1 || count > 4) {
                return interaction.reply({ content: 'Batch count must be between 1 and 4.', flags: [MessageFlags.Ephemeral] });
            }

            // Check if user has enough quota for the whole batch
            for (let i = 0; i < count; i++) {
                const [allowed, reason] = await checkPaywall(interaction, "art");
                if (!allowed) {
                    return interaction.reply({ content: `🛑 Not enough daily quota for a batch of ${count}. ${reason}`, flags: [MessageFlags.Ephemeral] });
                }
            }

            await interaction.reply(`🎨 Starting batch generation of ${count} images...`);
            
            for (let i = 0; i < count; i++) {
                try {
                    const imgResult = await generateImageFileService(openaiClient, IMAGE_MODEL, prompt);
                    recordUsage(interaction.user.id, "art");
                    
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
                
                const imageFile = await OpenAI.toFile(imageBuffer, imageAttachment.name || "image.png", {
                    type: imageAttachment.contentType || 'image/png'
                });

                let finalPrompt = prompt;
                if (level > 5) {
                    finalPrompt += " --high-detail --precision";
                }

                const result = await openaiClient.images.edit({
                    model: EDIT_MODEL,
                    image: imageFile,
                    prompt: finalPrompt,
                    n: 1,
                    size: "1024x1024"
                });
                
                let outResult;
                if (result.data && result.data[0] && result.data[0].b64_json) {
                    const out_bytes = Buffer.from(result.data[0].b64_json, 'base64');
                    outResult = new AttachmentBuilder(out_bytes, { name: 'art_edit.png' });
                } else if (result.data && result.data[0] && result.data[0].url) {
                    outResult = result.data[0].url;
                } else {
                    throw new Error("Failed to get image data from edit response.");
                }

                recordUsage(interaction.user.id, "art");
                if (level >= 7 && level <= 10) {
                    recordUsage(interaction.user.id, "high_edit");
                }

                if (typeof outResult === 'string') {
                    await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}\n${outResult}` });
                } else {
                    await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}`, files: [outResult] });
                }

            } catch (e) {
                await interaction.editReply({ content: `❌ Art edit failed: 
${e.name}: ${e.message}
` });
            }
        }
    },
};
