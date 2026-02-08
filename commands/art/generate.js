const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { genAIImageClient } = require('../../services/Google/client');
const { generateImageFileService } = require('../../services/Google/genai_images');
const { get_image_model } = require('../../services/ai/engine');
const { checkPaywall, recordUsage } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

const IMAGE_MODEL = get_image_model();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('generate')
        .setDescription('Generate an image.')
        .addStringOption(o => o.setName('prompt').setDescription('Prompt').setRequired(true))
        .addIntegerOption(o => o.setName('count').setDescription('Amount (max 2 free)').setRequired(false).setMinValue(1).setMaxValue(4)),

    async execute(interaction) {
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

                const messageOptions = { content: count > 1 ? `**Image ${i + 1}/${count}**` : `` };
                if (typeof imgResult === 'string') messageOptions.content += `${imgResult}`;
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
    }
};
