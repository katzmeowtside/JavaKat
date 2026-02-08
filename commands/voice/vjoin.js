const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { joinChannel } = require('../../services/voice/voice_manager_old');
const { checkPaywall } = require('../../services/permissions/paywall');
const { logError } = require('../../services/logging/file_logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vjoin')
        .setDescription('Make the bot join your current voice channel.'),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const voiceChannel = interaction.member.voice.channel;

        if (!voiceChannel) {
            return interaction.reply({ 
                content: "You need to be in a voice channel for me to join!", 
                flags: [MessageFlags.Ephemeral] 
            });
        }

        try {
            await joinChannel(voiceChannel, interaction.client);
            await interaction.reply({ content: `Joined **${voiceChannel.name}**!` });
        } catch (error) {
            logError(error, 'Failed to join voice channel');
            await interaction.reply({ 
                content: "Failed to join the voice channel.", 
                flags: [MessageFlags.Ephemeral] 
            });
        }
    },
};
