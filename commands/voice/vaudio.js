const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { playFile, getVoiceConnection, joinChannel } = require('../../services/voice/voice_manager_old');
const { checkPaywall } = require('../../services/permissions/paywall');
const fs = require('fs');
const path = require('path');

const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vaudio')
        .setDescription('Play a sound file from the audio folder.')
        .addStringOption(option => 
            option.setName('file')
                .setDescription('The name of the file to play')
                .setRequired(true)
        ),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const fileName = interaction.options.getString('file');
        const guildId = interaction.guild.id;
        
        // Ensure .mp3 extension
        const actualFile = fileName.endsWith('.mp3') ? fileName : `${fileName}.mp3`;
        const filePath = path.join(process.cwd(), 'audio', actualFile);

        if (!fs.existsSync(filePath)) {
            return interaction.reply({ 
                content: `File **${actualFile}** not found in the audio folder.`, 
                flags: [MessageFlags.Ephemeral] 
            });
        }

        let connection = getVoiceConnection(guildId);
        
        if (!connection) {
            const voiceChannel = interaction.member.voice.channel;
            if (!voiceChannel) {
                return interaction.reply({ 
                    content: "You need to be in a voice channel for me to play audio!", 
                    flags: [MessageFlags.Ephemeral] 
                });
            }
            connection = await joinChannel(voiceChannel, interaction.client);
        }

        await interaction.deferReply();

        try {
            await playFile(guildId, filePath);
            await interaction.editReply({ content: `Now playing: **${actualFile}**` });
        } catch (error) {
            logError(error, 'Error playing audio in command');
            await interaction.editReply({ 
                content: `Error playing audio: ${error.message}`
            });
        }
    },
};
