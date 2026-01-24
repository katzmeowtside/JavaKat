const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Helper function to read file content
function getInfo(fileName) {
    try {
        return fs.readFileSync(path.join(__dirname, 'buildabot', fileName), 'utf-8');
    } catch (error) {
        console.error(`Error reading ${fileName}:`, error);
        return `Error: Could not load the information file for ${fileName}.`;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('forhire')
        .setDescription('Informational menus about building a custom bot.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('feat_menu')
                .setDescription('Displays the feature menu for custom bots.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('api_providers')
                .setDescription('Displays a list of AI API providers and their pricing.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('api_models')
                .setDescription('Displays a list of recommended models for each API provider.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('bot_vibe')
                .setDescription('Displays the available personality themes for the bot.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('pricing')
                .setDescription('Displays general pricing and hosting information.')
        ),

    async execute(client, interaction) {
        const subcommand = interaction.options.getSubcommand();
        console.log('Executed /forhire subcommand:', subcommand);
        let title = '';
        let content = '';

        switch (subcommand) {
            case 'feat_menu':
                title = '📝 Feature Menu';
                content = getInfo('FEAT MENU.txt');
                break;
            case 'api_providers':
                title = '🔌 AI API Providers';
                content = getInfo('APIPROVIDERS.txt');
                break;
            case 'api_models':
                title = '🧠 Recommended AI Models';
                content = getInfo('models.txt');
                break;
            case 'bot_vibe':
                title = '🎭 Bot Personality Themes';
                content = getInfo('vibe.txt');
                break;
            case 'pricing':
                title = '💰 Pricing & Hosting';
                content = getInfo('pricemenu.txt');
                break;
        }

        // Discord's embed description has a 4096 character limit.
        // We need to chunk the content if it's too long.
        const embeds = [];
        const MAX_DESC_LENGTH = 4096;

        for (let i = 0; i < content.length; i += MAX_DESC_LENGTH) {
            const chunk = content.substring(i, Math.min(content.length, i + MAX_DESC_LENGTH));
            const embed = new EmbedBuilder()
                .setColor(0x5865F2);

            if (i === 0) {
                embed.setTitle(title);
            }
            
            embed.setDescription(chunk);
            embeds.push(embed);
        }

        await interaction.reply({ embeds: embeds, flags: [MessageFlags.Ephemeral] });
    },
};