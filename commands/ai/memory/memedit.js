const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { MemoryStore } = require('../../../services/ai/memory_store');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('memedit')
        .setDescription('Edit memory.')
        .addIntegerOption(o => o.setName('index').setDescription('Index').setRequired(true))
        .addStringOption(o => o.setName('text').setDescription('New content').setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const index = interaction.options.getInteger('index') - 1;
        const newText = interaction.options.getString('text');
        
        if (memoryStore.updateUserMemory(userId, guildId, index, newText)) {
            await interaction.reply({ content: `✅ Updated memory #${index + 1}.`, flags: [MessageFlags.Ephemeral] });
        } else {
            await interaction.reply({ content: `❌ Invalid index.`, flags: [MessageFlags.Ephemeral] });
        }
    }
};
