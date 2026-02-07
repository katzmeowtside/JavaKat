const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { checkPaywall } = require('../../services/permissions/paywall');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('say')
        .setDescription('Make the bot say something (Dev Only).')
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The message for the bot to repeat')
                .setRequired(true)
        ),

    async execute(interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "voice");
        if (!allowed) {
            return interaction.reply({ content: reason, flags: [MessageFlags.Ephemeral] });
        }

        const message = interaction.options.getString('message');
        await interaction.reply(message);
    },
};
