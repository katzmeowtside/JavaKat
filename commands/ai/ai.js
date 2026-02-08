const { 
    SlashCommandBuilder, 
    MessageFlags 
} = require('discord.js');
const { MemoryStore } = require('../../services/ai/memory_store');
const vectorMemory = require('../../services/ai/vector_memory');
const { convoKey } = require('../../services/ai/prompt_builder');
const { get_creator_id } = require('../../services/ai/engine');

const memoryStore = new MemoryStore();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ai')
        .setDescription('AI controls and memory.')
        .addSubcommandGroup(group => 
            group.setName('memory').setDescription('Manage long-term memory.')
                .addSubcommand(sub => sub.setName('remember').setDescription('Add memory.')
                    .addStringOption(o => o.setName('text').setDescription('Content').setRequired(true)))
                .addSubcommand(sub => sub.setName('forget').setDescription('Forget memory by keyword.')
                    .addStringOption(o => o.setName('text').setDescription('Keyword').setRequired(true)))
                .addSubcommand(sub => sub.setName('edit').setDescription('Edit memory.')
                    .addIntegerOption(o => o.setName('index').setDescription('Index').setRequired(true))
                    .addStringOption(o => o.setName('text').setDescription('New content').setRequired(true)))
                .addSubcommand(sub => sub.setName('list').setDescription('List memories.'))
        )
        .addSubcommand(sub => sub.setName('redo').setDescription('Regenerate last response.'))
        .addSubcommand(sub => sub.setName('rewind').setDescription('Undo conversation turns.')
            .addIntegerOption(o => o.setName('turns').setDescription('Amount').setRequired(false))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const group = interaction.options.getSubcommandGroup();

        // --- MEMORY GROUP ---
        if (group === 'memory') {
            const userId = interaction.user.id;
            const guildId = interaction.guild ? interaction.guild.id : 'dm';

            if (subcommand === 'remember') {
                const text = interaction.options.getString('text');
                memoryStore.saveUserMemory(userId, guildId, text);
                vectorMemory.addMemory(text, { userId, guildId }).catch(e => console.error("Vector save failed", e));
                await interaction.reply({ content: `🧠 **Remembered:** "${text}"`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'list') {
                const memories = memoryStore.getUserMemories(userId, guildId);
                if (memories.length === 0) return interaction.reply({ content: "No memories found.", flags: [MessageFlags.Ephemeral] });
                const list = memories.map((m, i) => `\`${i + 1}.\` ${m}`).join('\n');
                await interaction.reply({ content: `**Memories:**\n${list}`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'forget') {
                const keyword = interaction.options.getString('text').toLowerCase();
                const memories = memoryStore.getUserMemories(userId, guildId);
                const matchingIndices = [];
                memories.forEach((m, i) => { if (m.toLowerCase().includes(keyword)) matchingIndices.push(i); });
                
                if (matchingIndices.length === 0) return interaction.reply({ content: `No match for "${keyword}".`, flags: [MessageFlags.Ephemeral] });
                
                matchingIndices.sort((a, b) => b - a);
                matchingIndices.forEach(idx => memoryStore.deleteUserMemory(userId, guildId, idx));
                await interaction.reply({ content: `​Forgot ${matchingIndices.length} memories.`, flags: [MessageFlags.Ephemeral] });
            } else if (subcommand === 'edit') {
                const index = interaction.options.getInteger('index') - 1;
                const newText = interaction.options.getString('text');
                if (memoryStore.updateUserMemory(userId, guildId, index, newText)) {
                    await interaction.reply({ content: `✅ Updated memory #${index + 1}.`, flags: [MessageFlags.Ephemeral] });
                } else {
                    await interaction.reply({ content: `❌ Invalid index.`, flags: [MessageFlags.Ephemeral] });
                }
            }
        } 
        
        // --- CONTROL COMMANDS ---
        else if (subcommand === 'redo') {
            const key = convoKey(interaction);
            const history = interaction.client.history.get(key);
            if (!history || history.length < 2) return interaction.reply({ content: "Nothing to redo.", flags: [MessageFlags.Ephemeral] });
            
            if (history[history.length - 1].role === "assistant") history.pop();
            const lastUserMsg = history.pop();
            
            await interaction.deferReply();
            const msgObj = { author: interaction.user, channel: interaction.channel, guild: interaction.guild, content: lastUserMsg.content, attachments: new Map() };
            
            await interaction.client.generateAIResponse(msgObj, lastUserMsg.content, [], history, get_creator_id() === interaction.user.id, interaction.guild ? interaction.guild.id : "dm");
            await interaction.editReply("Redone.");
        } else if (subcommand === 'rewind') {
            const turns = interaction.options.getInteger('turns') || 1;
            const key = convoKey(interaction);
            const history = interaction.client.history.get(key);
            if (!history || history.length === 0) return interaction.reply({ content: "No history.", flags: [MessageFlags.Ephemeral] });
            
            let removed = 0;
            for(let i=0; i<turns*2; i++) { if(history.length>0) { history.pop(); removed++; } else break; }
            await interaction.reply({ content: `Rewound ${Math.floor(removed/2)} turns.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
