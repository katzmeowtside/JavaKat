const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { MemoryStore } = require('../../../services/ai/memory_store');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('memlist')
        .setDescription('List memories.'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const memories = memoryStore.getUserMemories(userId, guildId);
        
        if (memories.length === 0) return interaction.reply({ content: "No memories found.", flags: [MessageFlags.Ephemeral] });
        const list = memories.map((m, i) => `\`${i + 1}.\` ${m}`).join('\n');
        await interaction.reply({ content: `**Memories:**\n${list}`, flags: [MessageFlags.Ephemeral] });
    }
};