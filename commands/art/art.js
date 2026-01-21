const { SlashCommandBuilder } = require('discord.js');
const { openaiClient, getKatbotImageEditModel } = require('../../services/OpenAI/client');
const { generateImageFileService } = require('../../services/OpenAI/openai_images');
const { checkPaywall, recordUsage } = require('../../services/permissions/paywall');
const axios = require('axios'); // For fetching image attachments
const { Buffer } = require('node:buffer');

const KATBOT_IMAGE_EDIT_MODEL = getKatbotImageEditModel();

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
            return interaction.reply({ content: 'The OpenAI API key is missing. This command is disabled.', ephemeral: true });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'generate') {
            const prompt = interaction.options.getString('prompt');
            
            const [allowedArt, reasonArt] = await checkPaywall(interaction, "art");
            if (!allowedArt) {
                return interaction.reply({ content: `🛑 ${reasonArt}`, ephemeral: true });
            }

            if (prompt.length > 400) {
                const [allowedDetailed, reasonDetailed] = await checkPaywall(interaction, "detailed_prompts");
                if (!allowedDetailed) {
                    return interaction.reply({ content: `🛑 ${reasonDetailed}`, ephemeral: true });
                }
            }

            await interaction.deferReply();

            try {
                const imgFile = await generateImageFileService(openaiClient, KATBOT_IMAGE_EDIT_MODEL, prompt);
                recordUsage(interaction.user.id, "art");
                await interaction.editReply({ content: `**Prompt:** ${prompt}`, files: [imgFile] });
            } catch (e) {
                await interaction.editReply({ content: `❌ Art generation failed: 
${e.name}: ${e.message}
` });
            }

        } else if (subcommand === 'batch') {
            const count = interaction.options.getInteger('count');
            const prompt = interaction.options.getString('prompt');

            const [allowedFeature, reasonFeature] = await checkPaywall(interaction, "creator_features"); // 'scrapyard' in config
            if (!allowedFeature) {
                return interaction.reply({ content: `🛑 ${reasonFeature}`, ephemeral: true });
            }

            if (count < 1 || count > 4) {
                return interaction.reply({ content: 'Batch count must be between 1 and 4.', ephemeral: true });
            }

            // Check if user has enough quota for the whole batch
            for (let i = 0; i < count; i++) {
                const [allowed, reason] = await checkPaywall(interaction, "art");
                if (!allowed) {
                    return interaction.reply({ content: `🛑 Not enough daily quota for a batch of ${count}. ${reason}`, ephemeral: true });
                }
            }

            await interaction.reply(`🎨 Starting batch generation of ${count} images...`);
            
            for (let i = 0; i < count; i++) {
                try {
                    const imgFile = await generateImageFileService(openaiClient, KATBOT_IMAGE_EDIT_MODEL, prompt);
                    recordUsage(interaction.user.id, "art");
                    await interaction.channel.send({ content: `**Batch ${i + 1}/${count}:** ${prompt}`, files: [imgFile] });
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
                return interaction.reply({ content: `🛑 ${reason}`, ephemeral: true });
            }

            if (!imageAttachment.contentType || !imageAttachment.contentType.startsWith('image/')) {
                return interaction.reply({ content: 'Please attach a valid image file.', ephemeral: true });
            }

            await interaction.deferReply();

            try {
                // Fetch the image from the URL
                const response = await axios.get(imageAttachment.url, { responseType: 'arraybuffer' });
                const imageBuffer = Buffer.from(response.data);

                let finalPrompt = prompt;
                if (level > 5) {
                    finalPrompt += " --high-detail --precision";
                }

                // OpenAI API requires a file object with a name
                const imageFileForApi = {
                    name: imageAttachment.name,
                    data: imageBuffer
                };
                
                const result = await openaiClient.images.edit({
                    model: KATBOT_IMAGE_EDIT_MODEL,
                    image: imageFileForApi,
                    prompt: finalPrompt,
                    n: 1,
                    size: "1024x1024",
                    response_format: "b64_json"
                });
                
                if (result.data[0].b64_json) {
                    const out_bytes = Buffer.from(result.data[0].b64_json, 'base64');
                    const outputFile = new AttachmentBuilder(out_bytes, { name: 'art_edit.png' });
                    
                    recordUsage(interaction.user.id, "art");
                    if (level >= 7 && level <= 10) {
                        recordUsage(interaction.user.id, "high_edit");
                    }
                    
                    await interaction.editReply({ content: `**Edit Level ${level}:** ${prompt}`, files: [outputFile] });
                } else {
                    // Fallback in case of URL response (less likely with b64_json specified)
                    recordUsage(interaction.user.id, "art");
                     if (level >= 7 && level <= 10) {
                        recordUsage(interaction.user.id, "high_edit");
                    }
                    await interaction.editReply({ content: `**Edit Level ${level} complete:**\n` + result.data[0].url });
                }

            } catch (e) {
                await interaction.editReply({ content: `❌ Art edit failed: 
${e.name}: ${e.message}
` });
            }
        }
    },
};
