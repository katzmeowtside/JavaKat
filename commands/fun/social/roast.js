const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { genAITextClient } = require('../../../services/Google/client');
const { get_text_model } = require('../../../services/ai/engine');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roast')
        .setDescription('Roast a user.')
        .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
        .addStringOption(o => o.setName('intensity').setDescription('Intensity').setRequired(true)
            .addChoices({ name: 'Light', value: 'light' }, { name: 'Medium', value: 'medium' }, { name: 'Brutal', value: 'brutal' })),

    async execute(interaction) {
        if (!genAITextClient) return interaction.reply({ content: "AI offline.", flags: [MessageFlags.Ephemeral] });
        const target = interaction.options.getUser('user');
        const intensity = interaction.options.getString('intensity');
        await interaction.deferReply();
        
        let promptStyle = intensity === 'brutal' ? "ruthless, emotionally damaging" : (intensity === 'medium' ? "sarcastic, witty" : "playful, teasing");
        const sysPrompt = `Roast ${target.username}. Level: ${promptStyle}. Short and punchy.`;
        
        try {
            const res = await genAITextClient.models.generateContent({ 
                model: get_text_model(), 
                systemInstruction: sysPrompt,
                contents: [{ role: 'user', parts: [{ text: "Roast them." }] }]
            });
            // Using .text based on existing codebase patterns
            await interaction.editReply(`${target} ${res.text}`);
        } catch (e) {
            console.error(e);
            await interaction.editReply("Failed to roast.");
        }
    }
};