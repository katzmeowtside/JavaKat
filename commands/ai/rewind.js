const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { convoKey } = require('../../services/ai/prompt_builder');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rewind')
        .setDescription('Undo conversation turns.')
        .addIntegerOption(o => o.setName('turns').setDescription('Amount').setRequired(false)),

    async execute(interaction) {
        const turns = interaction.options.getInteger('turns') || 1;
        const key = convoKey(interaction);
        const history = interaction.client.history.get(key);
        if (!history || history.length === 0) return interaction.reply({ content: "No history.", flags: [MessageFlags.Ephemeral] });
        
        let removed = 0;
        for(let i=0; i<turns*2; i++) { if(history.length>0) { history.pop(); removed++; } else break; }
        await interaction.reply({ content: `Rewound ${Math.floor(removed/2)} turns.`, flags: [MessageFlags.Ephemeral] });
    }
};
