const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const ambientMemory = require('../../services/ai/ambient_memory');

const TYPE_EMOJIS = {
    preference: '💜',
    fact: '📌',
    event: '⚡',
    emotion: '💭',
};

function strengthBar(weight) {
    const filled = Math.round(weight * 5);
    return '█'.repeat(filled) + '░'.repeat(5 - filled);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ambient')
        .setDescription('View or manage your ambient memories.')
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('Show your top ambient memories in this server.')
        )
        .addSubcommand(sub =>
            sub.setName('clear')
                .setDescription('Delete all your ambient memories in this server.')
        ),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'list') {
            const snippets = ambientMemory.getUserSnippets(userId, guildId);

            if (snippets.length === 0) {
                return interaction.reply({
                    content: "No ambient memories yet. Just keep chatting — I'll pick things up naturally. 🐱",
                    flags: [MessageFlags.Ephemeral],
                });
            }

            const top = snippets.slice(0, 20);
            const lines = top.map((s, i) => {
                const emoji = TYPE_EMOJIS[s.type] || '📎';
                const bar = strengthBar(s.weight || 0.5);
                return `${i + 1}. ${emoji} ${s.text}\n   \`${bar}\` ${s.topic} · ×${s.frequency || 1}`;
            });

            const header = `**Ambient Memories** (${snippets.length} total)\n`;
            const content = header + lines.join('\n');

            // Discord 2000 char limit
            const truncated = content.length > 1900 ? content.substring(0, 1900) + '\n...' : content;

            return interaction.reply({
                content: truncated,
                flags: [MessageFlags.Ephemeral],
            });
        }

        if (subcommand === 'clear') {
            const removed = ambientMemory.deleteUserSnippets(userId, guildId);
            return interaction.reply({
                content: removed > 0
                    ? `Cleared **${removed}** ambient memories from this server. 🧹`
                    : "No ambient memories to clear.",
                flags: [MessageFlags.Ephemeral],
            });
        }
    }
};
