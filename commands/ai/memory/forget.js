const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { MemoryStore } = require('../../../services/ai/memory_store');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('forget')
        .setDescription('Forget memory by keyword.')
        .addStringOption(o => o.setName('text').setDescription('Keyword').setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const keyword = interaction.options.getString('text').toLowerCase();
        
        const memories = memoryStore.getUserMemories(userId, guildId);
        const matchingIndices = [];
        memories.forEach((m, i) => { if (m.toLowerCase().includes(keyword)) matchingIndices.push(i); });
        
        if (matchingIndices.length === 0) return interaction.reply({ content: `No match for "${keyword}".`, flags: [MessageFlags.Ephemeral] });
        
        matchingIndices.sort((a, b) => b - a);
        matchingIndices.forEach(idx => memoryStore.deleteUserMemory(userId, guildId, idx));
        await interaction.reply({ content: `​Forgot ${matchingIndices.length} memories.`, flags: [MessageFlags.Ephemeral] });
    }
};
