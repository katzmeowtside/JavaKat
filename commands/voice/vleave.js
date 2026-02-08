const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { leaveChannel, getVoiceConnection } = require('../../services/voice/voice_manager_old');
const { checkPaywall } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vleave')
        .setDescription('Disconnect the bot from the voice channel.'),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const connection = getVoiceConnection(interaction.guild.id);

        if (!connection) {
            return interaction.reply({ 
                content: "I'm not in a voice channel!", 
                flags: [MessageFlags.Ephemeral] 
            });
        }

        try {
            leaveChannel(interaction.guild.id);
            await interaction.reply({ content: "Disconnected from voice." });
        } catch (error) {
            logError(error, 'Failed to disconnect from voice channel');
            await interaction.reply({ 
                content: "Failed to disconnect.", 
                flags: [MessageFlags.Ephemeral] 
            });
        }
    },
};
