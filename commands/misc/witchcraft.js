const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { checkPaywall } = require('../../services/permissions/paywall');

// --- Placeholder Data ---
// TODO: Replace with the actual data from the Python bot.
const TAROT_CARDS = ["The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor"];
const YES_NO_ORACLE = ["Yes", "No", "Maybe", "Ask again later", "The answer is unclear"];
const SIGIL_ACTIONS = ["Focus on your breath", "Listen to a specific sound", "Feel the ground beneath you"];
const GROUNDING_EXERCISES = ["Name 5 things you can see", "Name 4 things you can feel", "Name 3 things you can hear"];


module.exports = {
    data: new SlashCommandBuilder()
        .setName('witchcraft')
        .setDescription('Divination, reflection, and symbolic tools.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('tarot')
                .setDescription('Draws a tarot card.')
                .addStringOption(option => option.setName('question').setDescription('Your question for the cards.').setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('yesno')
                .setDescription('A yes/no oracle.')
                .addStringOption(option => option.setName('question').setDescription('Your question for the oracle.').setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('sigil')
                .setDescription('Generates a sigil creation prompt.')
                .addStringOption(option => option.setName('intent').setDescription('Your intent for the sigil.').setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('ground')
                .setDescription('Provides a random grounding exercise.')
        ),

    async execute(client, interaction) {
        const [allowed, reason] = await checkPaywall(interaction, "personality_flavor");
        if (!allowed) {
            return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'tarot') {
            const question = interaction.options.getString('question');
            const card = TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)];
            const orientation = Math.random() < 0.5 ? "upright" : "reversed";
            
            let response = `🜂 **Tarot pull:** ${card} (${orientation})\n`;
            if (question) {
                response += `**Question:** ${question}\n`;
            }
            response += "Sit with the symbolism. What stands out immediately?";
            
            await interaction.reply(response);

        } else if (subcommand === 'yesno') {
            const question = interaction.options.getString('question');
            const answer = YES_NO_ORACLE[Math.floor(Math.random() * YES_NO_ORACLE.length)];

            let response = "🜂 **Yes / No Oracle**\n";
            if (question) {
                response += `**Question:** ${question}\n`;
            }
            response += `**Answer:** ${answer}`;

            await interaction.reply(response);

        } else if (subcommand === 'sigil') {
            const intent = interaction.options.getString('intent');
            const action = SIGIL_ACTIONS[Math.floor(Math.random() * SIGIL_ACTIONS.length)];

            let response = "🜂 **Sigil Prompt**\n";
            if (intent) {
                response += `**Intent:** ${intent}\n`;
            }
            response += `**Focus:** ${action}\n` +
                        "Write the intent without vowels, combine the remaining letters,\n" +
                        "simplify into a symbol, then release attachment to outcome.";
            
            await interaction.reply(response);

        } else if (subcommand === 'ground') {
            const exercise = GROUNDING_EXERCISES[Math.floor(Math.random() * GROUNDING_EXERCISES.length)];
            await interaction.reply(`🜂 **Grounding:** ${exercise}`);
        }
    },
};
