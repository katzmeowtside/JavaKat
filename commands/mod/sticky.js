const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { setSticky, removeSticky, hasSticky } = require('../../services/mod/sticky_service');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sticky')
        .setDescription('Manage sticky messages for this channel.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('set')
                .setDescription('Set a sticky message that stays at the bottom.')
                .addStringOption(option => 
                    option.setName('message')
                        .setDescription('The content of the sticky message.')
                        .setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('remove')
                .setDescription('Remove the sticky message from this channel.')
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // Mod only
    async execute(client, interaction) {
        const subcommand = interaction.options.getSubcommand();
        const channelId = interaction.channel.id;

        if (subcommand === 'set') {
            const content = interaction.options.getString('message');
            setSticky(channelId, content);
            await interaction.reply({ content: `✅ **Sticky message set!** It will appear when the next message is sent.`, flags: [MessageFlags.Ephemeral] });
        } else if (subcommand === 'remove') {
            if (!hasSticky(channelId)) {
                return interaction.reply({ content: `❌ There is no sticky message in this channel.`, flags: [MessageFlags.Ephemeral] });
            }
            removeSticky(channelId);
            await interaction.reply({ content: `🗑️ **Sticky message removed.** (The last one might stay until manually deleted).`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
