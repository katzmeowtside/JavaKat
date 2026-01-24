const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');
const { standardRrStore } = require('../../services/reactrole/standard_handler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reactionrole')
        .setDescription('Manage standard emoji reaction roles. (ADMIN/MOD only)')
        .addSubcommandGroup(group =>
            group
                .setName('reaction_roles')
                .setDescription('Reaction role management protocols.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('add')
                        .setDescription('Add a reaction role to a message.')
                        .addStringOption(option => option.setName('messageid').setDescription('The ID or Link of the message.').setRequired(true))
                        .addRoleOption(option => option.setName('role').setDescription('The role to assign.').setRequired(true))
                        .addStringOption(option => option.setName('emoji').setDescription('The emoji to react with.').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('remove')
                        .setDescription('Remove a reaction role from a message.')
                        .addStringOption(option => option.setName('messageid').setDescription('The ID or Link of the message.').setRequired(true))
                        .addStringOption(option => option.setName('emoji').setDescription('The emoji to remove.').setRequired(true))
                )
        ),
    async execute(client, interaction) {
        const isUserOwner = await isOwner(client, interaction);
        const isUserMod = await isServerModOrAdmin(client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        let messageIdInput = interaction.options.getString('messageid');
        
        // Handle message link
        if (messageIdInput.includes('/')) {
            messageIdInput = messageIdInput.split('/').pop();
        }
        
        const messageId = messageIdInput;

        // Fetch the message to ensure it exists and to react to it
        let msg;
        try {
            msg = await interaction.channel.messages.fetch(messageId);
        } catch (error) {
            return interaction.reply({ content: "❌ Message not found in this channel.", flags: [MessageFlags.Ephemeral] });
        }

        const configKey = String(messageId);
        let currentConfig = standardRrStore.get(configKey) || {
            guild: interaction.guild.id,
            channel: interaction.channel.id,
            message: messageId,
            reactions: []
        };

        if (subcommand === 'add') {
            const role = interaction.options.getRole('role');
            const emoji = interaction.options.getString('emoji');

            // Basic duplicate check
            if (currentConfig.reactions.some(r => r.emoji === emoji)) {
                return interaction.reply({ content: `❌ Reaction role for ${emoji} already exists on this message.`, flags: [MessageFlags.Ephemeral] });
            }

            // Verify emoji by trying to react
            try {
                await msg.react(emoji);
            } catch (error) {
                return interaction.reply({ content: `❌ Failed to react with ${emoji}. Ensure I have access to it and it's valid.`, flags: [MessageFlags.Ephemeral] });
            }

            currentConfig.reactions.push({
                emoji: emoji,
                role: role.id
            });
            standardRrStore.set(configKey, currentConfig);

            await interaction.reply({ content: `✅ Added reaction role: ${emoji} -> **${role.name}**`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'remove') {
            const emoji = interaction.options.getString('emoji');

            const originalLength = currentConfig.reactions.length;
            currentConfig.reactions = currentConfig.reactions.filter(r => r.emoji !== emoji);

            if (currentConfig.reactions.length === originalLength) {
                return interaction.reply({ content: `❌ No reaction role found for ${emoji} on this message.`, flags: [MessageFlags.Ephemeral] });
            }

            // Try to remove the bot's reaction
            try {
                // To remove bot's reaction, we need to find it first or just removeSelf
                const botReaction = msg.reactions.cache.get(emoji) || msg.reactions.cache.find(r => r.emoji.name === emoji || r.emoji.toString() === emoji);
                if (botReaction) {
                    await botReaction.users.remove(client.user.id);
                }
            } catch (e) {
                // Ignore error if we can't remove reaction
            }

            if (currentConfig.reactions.length === 0) {
                standardRrStore.delete(configKey);
            } else {
                standardRrStore.set(configKey, currentConfig);
            }

            await interaction.reply({ content: `✅ Removed reaction role for ${emoji}.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};