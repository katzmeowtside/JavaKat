const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { genAITextClient } = require('../../services/Google/client');
const { get_text_model } = require('../../services/ai/engine');
const { logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roast')
        .setDescription('Roast a user using AI.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The target to roast.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('intensity')
                .setDescription('How hard should I go?')
                .setRequired(true)
                .addChoices(
                    { name: 'Light (Playful)', value: 'light' },
                    { name: 'Medium (Spicy)', value: 'medium' },
                    { name: 'Scorched Earth (Ruthless)', value: 'brutal' }
                )),
    async execute(interaction) {
        if (!genAITextClient) {
            return interaction.reply({ content: "My AI brain is offline.", flags: [MessageFlags.Ephemeral] });
        }

        const targetUser = interaction.options.getUser('user');
        const intensity = interaction.options.getString('intensity');

        await interaction.deferReply();

        let promptIntensity = "";
        switch (intensity) {
            case 'light': 
                promptIntensity = "playful, teasing, and lighthearted. Like a friend poking fun."; 
                break;
            case 'medium': 
                promptIntensity = "sarcastic, witty, and sharp. A solid burn."; 
                break;
            case 'brutal': 
                promptIntensity = "ruthless, emotionally damaging, and creative. Use almost-feelings-getting-hurt levels of insight. But keep it within Discord TOS (no hate speech/slurs)."; 
                break;
        }

        const systemPrompt = `You are a professional roaster. 
Your target is: ${targetUser.username}. 
Your goal: Deliver a single, devastating roast.
Intensity Level: ${promptIntensity}
Style: Short, punchy, and direct. Do not write a paragraph. Just one or two sentences.`;

        try {
            const model = genAITextClient.getGenerativeModel({ 
                model: get_text_model(), 
                systemInstruction: systemPrompt 
            });

            const result = await model.generateContent("Roast them.");
            const roast = result.response.text();

            await interaction.editReply({ content: `${targetUser} ${roast}` });

        } catch (error) {
            logError(error, `Roast Error | User: ${interaction.user.tag} (${interaction.user.id})`);
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.editReply({ content: "I tried to think of a roast, but I felt bad. (Or an error occurred.)" });
        }
    },
};