const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { JsonStore } = require('../../services/storage/json_store');

const configStore = new JsonStore('server_configs.json');

const PERSONALITIES = {
    "default": "The standard KatBot personality: helpful, artistic, and slightly mysterious.",
    "glitch": "More erratic, focused on digital decay and aesthetic errors. Uses more tech-jargon.",
    "aloof": "Cold, distant, and extremely efficient. Minimalist responses.",
    "mystic": "Focuses on symbolism, tarot, and cryptic wisdom.",
    "cat": "Maximum meowing. Very feline-centric perspective."
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('personality')
        .setDescription('Toggles or sets the bot personality for this server.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('set')
                .setDescription('Set the server personality.')
                .addStringOption(option => 
                    option.setName('name')
                        .setDescription('Select a personality.')
                        .setRequired(true)
                        .addChoices(
                            ...Object.keys(PERSONALITIES).map(k => ({ name: k.charAt(0).toUpperCase() + k.slice(1), value: k }))
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('custom')
                .setDescription('Set a custom personality prompt (Owner/Mod only).')
                .addStringOption(option => option.setName('prompt').setDescription('The custom system prompt prefix.').setRequired(true))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Check current personality.')
        ),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild ? interaction.guild.id : 'dm';
        let guildConfig = configStore.get(guildId) || {};

        if (subcommand === 'set') {
            const name = interaction.options.getString('name');
            guildConfig.personality = name;
            guildConfig.custom_prompt = null; // Clear custom if setting a preset
            configStore.set(guildId, guildConfig);
            await interaction.reply({ content: `🎭 Personality set to **${name}**.`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'custom') {
            const prompt = interaction.options.getString('prompt');
            guildConfig.personality = "custom";
            guildConfig.custom_prompt = prompt;
            configStore.set(guildId, guildConfig);
            await interaction.reply({ content: `🎭 Custom personality prompt applied.`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'status') {
            const p = guildConfig.personality || "default";
            const desc = PERSONALITIES[p] || "Custom prompt active.";
            await interaction.reply({ content: `🎭 Current Personality: **${p}**\n*${desc}*`, flags: [MessageFlags.Ephemeral] });
        }
    },
};
