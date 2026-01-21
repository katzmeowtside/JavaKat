const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { MemoryStore } = require('../../services/ai/memory_store');
const { checkPaywall } = require('../../services/permissions/paywall');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('memory')
        .setDescription('Manage what KatBot remembers about you (per server).')
        .addSubcommand(subcommand =>
            subcommand
                .setName('remember')
                .setDescription('Add a new memory.')
                .addStringOption(option => option.setName('text').setDescription('What should I remember?').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('forget')
                .setDescription('Forget a specific memory.')
                .addIntegerOption(option => option.setName('index').setDescription('The memory index to forget (from /memory list).').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('list')
                .setDescription('List all memories.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('edit')
                .setDescription('Edit a specific memory.')
                .addIntegerOption(option => option.setName('index').setDescription('The memory index to edit.').setRequired(true))
                .addStringOption(option => option.setName('new_text').setDescription('The new memory text.').setRequired(true))
        ),
    async execute(client, interaction) {
        // Basic feature check - maybe require pullstrings for complex edits?
        // For now, allow basic memory for everyone as per request
        
        const subcommand = interaction.options.getSubcommand();
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';

        if (subcommand === 'remember') {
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
            const index = interaction.options.getInteger('index') - 1; // User input is 1-based
            if (memoryStore.deleteUserMemory(userId, guildId, index)) {
                await interaction.reply({ content: `🗑️ **Forgot memory #${index + 1}.**`, flags: [MessageFlags.Ephemeral] });
            } else {
                await interaction.reply({ content: `❌ Invalid memory index. Check \`/memory list\`.`, flags: [MessageFlags.Ephemeral] });
            }

        } else if (subcommand === 'edit') {
            const index = interaction.options.getInteger('index') - 1;
            const newText = interaction.options.getString('new_text');
            
            if (memoryStore.updateUserMemory(userId, guildId, index, newText)) {
                await interaction.reply({ content: `✅ **Updated memory #${index + 1}:** "${newText}"`, flags: [MessageFlags.Ephemeral] });
            } else {
                await interaction.reply({ content: `❌ Invalid memory index.`, flags: [MessageFlags.Ephemeral] });
            }
        }
    },
};
