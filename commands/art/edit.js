const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const axios = require('axios');
const { Buffer } = require('node:buffer');
const { genAIImageClient } = require('../../services/Google/client');
const { generateImageFileService } = require('../../services/Google/genai_images');
const { get_image_model } = require('../../services/ai/engine');
const { checkPaywall, recordUsage } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

const IMAGE_MODEL = get_image_model();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('edit')
        .setDescription('Edit an image.')
        .addAttachmentOption(o => o.setName('image').setDescription('Image to edit').setRequired(true))
        .addStringOption(o => o.setName('prompt').setDescription('Edit prompt').setRequired(true))
        .addIntegerOption(o => o.setName('intensity').setDescription('Intensity').setRequired(true).setMinValue(1).setMaxValue(10)),

    async execute(interaction) {
        let imageAttachment = interaction.options.getAttachment('image');
        const prompt = interaction.options.getString('prompt');
        const level = interaction.options.getInteger('intensity');

        const [allowed, reason] = await checkPaywall(interaction, "art_edit", { edit_level: level });
        if (!allowed) return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
        
        await interaction.deferReply();

        try {
            const response = await axios.get(imageAttachment.url, { responseType: 'arraybuffer' });
            const imgResult = await generateImageFileService(genAIImageClient, IMAGE_MODEL, prompt, Buffer.from(response.data));
            recordUsage(interaction.user.id, "art");

            if (typeof imgResult === 'string') await interaction.editReply({ content: `**Edit Level ${level}**
${imgResult}` });
            else await interaction.editReply({ content: `**Edit Level ${level}**`, files: [imgResult] });

        } catch (e) {
             logError(e, "Art edit failed");
             await interaction.editReply({ content: `❌ Art edit failed: ${e.name}: ${e.message}` });
        }
    }
};
