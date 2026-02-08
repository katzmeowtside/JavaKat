const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { handleVoiceTrigger } = require('../../triggers/voice_trigger_handler');
const { getVoiceConnection } = require('../../services/voice/voice_manager_old');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kat')
        .setDescription('KatBot voice commands.')
        .addSubcommand(sub =>
            sub.setName('respond')
                .setDescription('Trigger KatBot to respond to the current voice conversation.')
                .addStringOption(o => o.setName('prompt').setDescription('Optional manual prompt for the response.'))
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'respond') {
            const guild = interaction.guild;
            if (!guild) return interaction.reply({ content: "This command can only be used in a server.", flags: [MessageFlags.Ephemeral] });

            const connection = getVoiceConnection(guild.id);
            if (!connection) {
                return interaction.reply({ content: "I am not in a voice channel!", flags: [MessageFlags.Ephemeral] });
            }

            const manualPrompt = interaction.options.getString('prompt');
            
            // Acknowledge the command
            await interaction.reply({ content: "Acknowledged. Processing conversation context...", flags: [MessageFlags.Ephemeral] });

            // Trigger the voice response sequence
            await handleVoiceTrigger(guild, interaction.member, interaction.client, manualPrompt);
        }
    }
};
