const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');
const { JsonStore } = require('../../services/storage/json_store');

const premiumStore = new JsonStore('premium_users.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('paid')
        .setDescription('Manage global premium users. (DEV only)')
        .addSubcommandGroup(group =>
            group
                .setName('paid_users')
                .setDescription('Premium user management.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('add')
                        .setDescription('Add a user to the premium list.')
                        .addUserOption(option => option.setName('user').setDescription('The user to add.').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('remove')
                        .setDescription('Remove a user from the premium list.')
                        .addUserOption(option => option.setName('user').setDescription('The user to remove.').setRequired(true))
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('list')
                        .setDescription('List all premium users.')
                )
        ),
    async execute(client, interaction) {
        if (!await isOwner(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'add') {
            const user = interaction.options.getUser('user');
            
            const userData = {
                tier: 'sparechange', // Default tier as per previous logic
                added_at: Date.now(),
                added_by: interaction.user.id
            };
            
            premiumStore.set(user.id, userData);
            
            await interaction.reply({ content: `✅ Added **${user.tag}** to global premium list.`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'remove') {
            const user = interaction.options.getUser('user');
            
            if (!premiumStore.get(user.id)) {
                return interaction.reply({ content: `❌ User **${user.tag}** is not in the premium list.`, flags: [MessageFlags.Ephemeral] });
            }
            
            premiumStore.delete(user.id);
            await interaction.reply({ content: `✅ Removed **${user.tag}** from global premium list.`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'list') {
            const allUsers = premiumStore.all();
            const list = Object.entries(allUsers).map(([id, data]) => `<@${id}>: **${data.tier}**`).join('\n');
            
            if (!list) {
                return interaction.reply({ content: "No premium users found.", flags: [MessageFlags.Ephemeral] });
            }
            
            await interaction.reply({ content: `**Global Premium Users:**\n${list}`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
