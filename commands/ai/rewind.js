const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { convoKey } = require('../../services/ai/prompt_builder');
const { checkPaywall } = require('../../services/permissions/paywall');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rewind')
        .setDescription('Removes the last X turns from conversation history.')
        .addIntegerOption(option =>
            option.setName('turns')
                .setDescription('Number of turns to remove (default: 1)')
                .setRequired(false)),
    async execute(interaction) { // client is now the first argument
        /*
        const [allowed, reason] = await checkPaywall(interaction, "memory_control");
        if (!allowed) {
            return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
        }
        */

        const turns = interaction.options.getInteger('turns') || 1;
        
        const key = convoKey(interaction);
        const convoHistory = interaction.client.history.get(key);

        if (!convoHistory || convoHistory.length === 0) {
            return interaction.reply({ content: "No conversation history to rewind.", flags: [MessageFlags.Ephemeral] });
        }

        let removed = 0;
        for (let i = 0; i < turns * 2; i++) { // Each turn is 2 messages (user + assistant)
            if (convoHistory.length > 0) {
                convoHistory.pop();
                removed++;
            } else {
                break;
            }
        }
        
        await interaction.reply({ content: `⏪ Rewound ${Math.floor(removed / 2)} turns.`, flags: [MessageFlags.Ephemeral] });
    },
};