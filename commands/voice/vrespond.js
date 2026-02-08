const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { speakAIResponse } = require('../../events/voice_interactions');
const { getVoiceConnection } = require('../../services/voice/voice_manager_old');
const { checkPaywall } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vrespond')
        .setDescription('Make KatBot respond to a specific prompt in voice.')
        .addStringOption(option => 
            option.setName('prompt')
                .setDescription('The prompt you want KatBot to respond to')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('context')
                .setDescription('The tone/mode of the response')
                .addChoices(
                    { name: 'Casual Banter (Fast)', value: 'casual' },
                    { name: 'Podcast (ElevenLabs)', value: 'podcast' },
                    { name: 'Storytelling (ElevenLabs)', value: 'story' },
                    { name: 'Announcement (ElevenLabs)', value: 'announce' }
                )
                .setRequired(false)
        ),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const guildId = interaction.guild.id;
        const connection = getVoiceConnection(guildId);

        if (!connection) {
            return interaction.reply({ 
                content: "I need to be in a voice channel first!", 
                flags: [MessageFlags.Ephemeral] 
            });
        }

        const prompt = interaction.options.getString('prompt');
        const context = interaction.options.getString('context') || 'casual';
        
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            const responseText = await speakAIResponse(interaction.guild, interaction.member, interaction.client, prompt, context);
            await interaction.editReply({ content: `🗣️ **[${context.toUpperCase()}] response:** ${responseText}` });
        } catch (error) {
            logError(error, 'Failed to get voice response');
            await interaction.editReply({ content: `Failed to get response: ${error.message}` });
        }
    },
};
