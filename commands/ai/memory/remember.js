const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { MemoryStore } = require('../../../services/ai/memory_store');
const vectorMemory = require('../../../services/ai/vector_memory');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remember')
        .setDescription('Add a memory.')
        .addStringOption(o => o.setName('text').setDescription('Content').setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const text = interaction.options.getString('text');
        
        memoryStore.saveUserMemory(userId, guildId, text);
        vectorMemory.addMemory(text, { userId, guildId }).catch(e => console.error("Vector save failed", e));
        
        await interaction.reply({ content: `🧠 **Remembered:** "${text}"`, flags: [MessageFlags.Ephemeral] });
    }
};
