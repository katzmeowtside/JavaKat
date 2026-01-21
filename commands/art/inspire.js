const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { InspirePromptGen } = require('../../services/inspire/prompt_gen.js');
const path = require('path');

const inspireGen = new InspirePromptGen(path.join(__dirname, '..', '..', 'data', 'inspire', 'state.json'));

module.exports = {
    data: new SlashCommandBuilder()
        .setName('inspire')
        .setDescription('Gets a random inspire prompt.'),
    async execute(interaction) {
        await interaction.reply(inspireGen.uniquePrompt());
    },
};
