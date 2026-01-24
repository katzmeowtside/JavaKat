const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { MemoryStore } = require('../../services/ai/memory_store');
const { checkPaywall } = require('../../services/permissions/paywall');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('memory')
        .setDescription('Manage what KatBot remembers about you (per server).')
        .addSubcommandGroup(group =>
            group
                .setName('memory')
                .setDescription('Memory management protocols.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('add')
                        .setDescription('Add a new memory.')
                        .addStringOption(option => option.setName('text').setDescription('What should I remember?').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('edit')
                        .setDescription('Edit a specific memory.')
                        .addIntegerOption(option => option.setName('index').setDescription('The memory index to edit.').setRequired(true))
                        .addStringOption(option => option.setName('text').setDescription('The new memory text.').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('forget')
                        .setDescription('Forget memories containing specific keywords.')
                        .addStringOption(option => option.setName('text').setDescription('Keywords to search and forget.').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('list')
                        .setDescription('List all memories.')
                )
        ),
    async execute(client, interaction) {
        const subcommand = interaction.options.getSubcommand();
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';

        if (subcommand === 'add') {
            const text = interaction.options.getString('text');
            memoryStore.saveUserMemory(userId, guildId, text);
            await interaction.reply({ content: `🧠 **Remembered:** "${text}"`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'list') {
            const memories = memoryStore.getUserMemories(userId, guildId);
            if (memories.length === 0) {
                return interaction.reply({ content: "I don't have any memories stored for you in this server.", flags: [MessageFlags.Ephemeral] });
            }
            
            const list = memories.map((m, i) => `\`${i + 1}.\` ${m}`).join('\n');
            await interaction.reply({ content: `**My Memories of You:**\n${list}`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'forget') {
            const keyword = interaction.options.getString('text').toLowerCase();
            const memories = memoryStore.getUserMemories(userId, guildId);
            
            // Find all indices that match
            const matchingIndices = [];
            memories.forEach((m, i) => {
                if (m.toLowerCase().includes(keyword)) {
                    matchingIndices.push(i);
                }
            });

            if (matchingIndices.length === 0) {
                return interaction.reply({ content: `❌ No memories found containing "${keyword}".`, flags: [MessageFlags.Ephemeral] });
            }

            // Delete in reverse order to maintain indices
            matchingIndices.sort((a, b) => b - a);
            matchingIndices.forEach(idx => {
                memoryStore.deleteUserMemory(userId, guildId, idx);
            });

            await interaction.reply({ content: `🗑️ **Forgot ${matchingIndices.length} memory/memories** containing "${keyword}".`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'edit') {
            const index = interaction.options.getInteger('index') - 1;
            const newText = interaction.options.getString('text');
            
            if (memoryStore.updateUserMemory(userId, guildId, index, newText)) {
                await interaction.reply({ content: `✅ **Updated memory #${index + 1}:** "${newText}"`, flags: [MessageFlags.Ephemeral] });
            } else {
                await interaction.reply({ content: `❌ Invalid memory index.`, flags: [MessageFlags.Ephemeral] });
            }
        }
    },
};
