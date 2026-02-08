const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { speak, getVoiceConnection, joinChannel } = require('../../services/voice/voice_manager_old');
const { checkPaywall } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vsay')
        .setDescription('Convert text to speech and play it in the voice channel.')
        .addStringOption(option => 
            option.setName('text')
                .setDescription('The text you want the bot to say')
                .setRequired(true)
                .setMaxLength(200)
        ),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const text = interaction.options.getString('text');
        const guildId = interaction.guild.id;
        
        let connection = getVoiceConnection(guildId);
        
        // If not in a channel, try to join the user's channel
        if (!connection) {
            const voiceChannel = interaction.member.voice.channel;
            if (!voiceChannel) {
                return interaction.reply({ 
                    content: "You need to be in a voice channel, or I need to be already in one!", 
                    flags: [MessageFlags.Ephemeral] 
                });
            }
            connection = await joinChannel(voiceChannel, interaction.client);
        }

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            await speak(guildId, text);
            await interaction.editReply({ content: `Playing TTS: "${text}"` });
        } catch (error) {
            logError(error, 'Error playing vsay TTS');
            await interaction.editReply({ 
                content: `Error playing TTS: ${error.message}`
            });
        }
    },
};
