const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { InspirePromptGen } = require('../../services/inspire/prompt_gen.js');
const { getUserCapabilities } = require('../../services/permissions/paywall');
const path = require('path');

const inspireGen = new InspirePromptGen(path.join(__dirname, '..', '..', 'data', 'inspire', 'state.json'));

module.exports = {
    data: new SlashCommandBuilder()
        .setName('inspire')
        .setDescription('Gets a random inspire prompt.')
        .addStringOption(option =>
            option.setName('detail')
                .setDescription('Level of detail for the prompt.')
                .setRequired(false)
                .addChoices(
                    { name: 'Low (Default)', value: '1' },
                    { name: 'Medium (Glitch/Scrapyard)', value: '2' },
                    { name: 'High (Prompter)', value: '3' }
                )
        ),
    async execute(client, interaction) {
        // Use member if in guild, otherwise user
        const target = interaction.member || interaction.user;
        const caps = await getUserCapabilities(target);
        
        let requestedLevel = 1;
        try {
            if (interaction.options && typeof interaction.options.getString === 'function') {
                requestedLevel = parseInt(interaction.options.getString('detail') || '1');
            } else if (interaction.options && interaction.options.get) {
                const opt = interaction.options.get('detail');
                if (opt) requestedLevel = parseInt(opt.value);
            }
        } catch (e) {
            console.error("Error reading options:", e);
        }
        
        // Permission Check
        if (requestedLevel === 3) {
            if (!caps.features.has("detailed_prompts") && !caps.is_creator) {
                return interaction.reply({
                    content: "🚫 **Access Denied** // *High-fidelity signals require enhanced neural pathways.*\nYour current connection cannot sustain this level of detail.", 
                    flags: [MessageFlags.Ephemeral] 
                });
            }
        } else if (requestedLevel === 2) {
            const hasGlitch = caps.edit_levels.has(4);
            const hasScrapyard = caps.features.has("creator_features");
            const hasPrompter = caps.features.has("detailed_prompts");
            
            if (!hasGlitch && !hasScrapyard && !hasPrompter && !caps.is_creator) {
                return interaction.reply({
                    content: "⚠️ **Signal Lost** // *Medium-band frequencies unavailable.*\nTry stabilizing your connection or check your access protocols.", 
                    flags: [MessageFlags.Ephemeral] 
                });
            }
        }

        const prompt = inspireGen.uniquePrompt(requestedLevel);
        await interaction.reply(prompt);
    },
};
