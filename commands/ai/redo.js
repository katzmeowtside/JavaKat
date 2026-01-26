const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { convoKey } = require('../../services/ai/prompt_builder');
const { checkPaywall } = require('../../services/permissions/paywall');
const { get_creator_id } = require('../../services/ai/engine');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('redo')
        .setDescription('Re-generates the last AI response.'),
    async execute(interaction) { // client is now the first argument
        /*
        const [allowed, reason] = await checkPaywall(interaction, "memory_control");
        if (!allowed) {
            return interaction.reply({ content: `🛑 ${reason}`, flags: [MessageFlags.Ephemeral] });
        }
        */

        const key = convoKey(interaction);
        const convoHistory = interaction.client.history.get(key);

        if (!convoHistory || convoHistory.length < 2) {
            return interaction.reply({ content: "Nothing to redo.", flags: [MessageFlags.Ephemeral] });
        }

        // Remove the last assistant message
        if (convoHistory[convoHistory.length - 1].role === "assistant") {
            convoHistory.pop();
        }
        
        // Now the last message is the user message.
        const lastUserMessage = convoHistory.pop();

        // Defer reply, as the AI generation might take time
        await interaction.deferReply();

        const contentText = lastUserMessage.content;
        const imageUrls = []; // Redo currently doesn't re-process images from original message

        const isCreator = (get_creator_id() === interaction.user.id);
        const guildIdStr = interaction.guild ? String(interaction.guild.id) : "dm";

        // Create a message-like object from the interaction for generateAIResponse
        const messageLikeObject = {
            author: interaction.user,
            channel: interaction.channel,
            guild: interaction.guild,
            content: contentText, // Use the extracted contentText
            attachments: new Map(), // No attachments for redo unless stored in history
            // Add other properties if generateAIResponse needs them (e.g., reference)
            // For redo, we're essentially taking the last user input as a fresh message.
        };

        await interaction.client.generateAIResponse(
            messageLikeObject,
            contentText,
            imageUrls,
            convoHistory,
            isCreator,
            guildIdStr
        );
        
        // Edit the original deferred reply to indicate completion
        await interaction.editReply({ content: "AI response re-generated." });
    },
};