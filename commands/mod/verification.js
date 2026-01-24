const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { JsonStore } = require('../../services/storage/json_store');
const { isServerModOrAdmin, isOwner } = require('../../services/permissions/checks');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('verification')
        .setDescription('Manage auto-kick for unverified members. (ADMIN/MOD only)')
        .addSubcommandGroup(group =>
            group
                .setName('human_proof')
                .setDescription('Verification protocols.')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('enable')
                        .setDescription('Enables auto-kick.')
                        .addBooleanOption(option => option.setName('status').setDescription('Set to true to enable.').setRequired(true))
                        .addIntegerOption(option => 
                            option.setName('grace_period')
                                .setDescription('Minutes before kicking (default 15).')
                                .setRequired(false)
                        )
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('disable')
                        .setDescription('Disables auto-kick.')
                )
        ),
    async execute(client, interaction) {
        const isUserOwner = await isOwner(client, interaction);
        const isUserMod = await isServerModOrAdmin(client, interaction);

        if (!isUserMod && !isUserOwner) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;
        let guildConfig = configStore.get(guildId) || {};

        if (subcommand === 'enable') {
            const status = interaction.options.getBoolean('status');
            if (!status) {
                guildConfig.verification_enabled = false;
                configStore.set(guildId, guildConfig);
                return interaction.reply("✅ Verification auto-kick disabled.");
            }
            const gracePeriod = interaction.options.getInteger('grace_period') || 15;
            guildConfig.verification_enabled = true;
            guildConfig.verification_grace_period = gracePeriod;
            configStore.set(guildId, guildConfig);
            await interaction.reply(`✅ Verification auto-kick enabled. Unverified members will be kicked after ${gracePeriod} minutes.`);

        } else if (subcommand === 'disable') {
            guildConfig.verification_enabled = false;
            configStore.set(guildId, guildConfig);
            await interaction.reply("✅ Verification auto-kick disabled.");
        }
    },
};