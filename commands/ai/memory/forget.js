const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { MemoryStore } = require('../../../services/ai/memory_store');
const ambientMemory = require('../../../services/ai/ambient_memory');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('forget')
        .setDescription('Forget memory by keyword.')
        .addStringOption(o => o.setName('text').setDescription('Keyword').setRequired(false))
        .addBooleanOption(o => o.setName('ambient').setDescription('Clear all ambient memories too?').setRequired(false)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const keyword = interaction.options.getString('text');
        const clearAmbient = interaction.options.getBoolean('ambient') || false;

        const results = [];

        // Standard memory forget (keyword-based)
        if (keyword) {
            const memories = memoryStore.getUserMemories(userId, guildId);
            const matchingIndices = [];
            memories.forEach((m, i) => { if (m.toLowerCase().includes(keyword.toLowerCase())) matchingIndices.push(i); });

            if (matchingIndices.length > 0) {
                matchingIndices.sort((a, b) => b - a);
                matchingIndices.forEach(idx => memoryStore.deleteUserMemory(userId, guildId, idx));
                results.push(`Forgot ${matchingIndices.length} memories matching "${keyword}".`);
            } else {
                results.push(`No match for "${keyword}".`);
            }
        }

        // Ambient memory clear
        if (clearAmbient) {
            const removed = ambientMemory.deleteUserSnippets(userId, guildId);
            results.push(removed > 0
                ? `Cleared ${removed} ambient memories.`
                : 'No ambient memories to clear.');
        }

        if (results.length === 0) {
            return interaction.reply({ content: 'Specify a keyword or use `ambient: true` to clear ambient memories.', flags: [MessageFlags.Ephemeral] });
        }

        await interaction.reply({ content: results.join('\n'), flags: [MessageFlags.Ephemeral] });
    }
};
