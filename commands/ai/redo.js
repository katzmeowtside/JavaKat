const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { convoKey } = require('../../services/ai/prompt_builder');
const { get_creator_id } = require('../../services/ai/engine');

module.exports = {
    data: new SlashCommandBuilder().setName('redo').setDescription('Regenerate last response.'),
    async execute(interaction) {
        const key = convoKey(interaction);
        const history = interaction.client.history.get(key);
        if (!history || history.length < 2) return interaction.reply({ content: "Nothing to redo.", flags: [MessageFlags.Ephemeral] });
        
        if (history[history.length - 1].role === "assistant") history.pop();
        const lastUserMsg = history.pop();
        
        await interaction.deferReply();
        const msgObj = { author: interaction.user, channel: interaction.channel, guild: interaction.guild, content: lastUserMsg.content, attachments: new Map() };
        
        await interaction.client.generateAIResponse(msgObj, lastUserMsg.content, [], history, get_creator_id() === interaction.user.id, interaction.guild ? interaction.guild.id : "dm");
        await interaction.editReply("Redone.");
    }
};
