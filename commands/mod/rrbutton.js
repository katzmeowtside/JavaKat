const { MessageFlags, SlashCommandBuilder, ButtonStyle, ActionRowBuilder, ButtonBuilder } = require('discord.js');
const { isServerModOrAdmin } = require('../../services/permissions/checks');
const { rrStore } = require('../../services/reactrole/interaction_handler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rrbutton')
        .setDescription('Manage reaction role buttons.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('add')
                .setDescription('Add a react role button to a message.')
                .addStringOption(option => option.setName('message_id').setDescription('The ID or Link of the message.').setRequired(true))
                .addRoleOption(option => option.setName('role').setDescription('The role to assign.').setRequired(true))
                .addStringOption(option => option.setName('custom_id').setDescription('Unique ID for this button.').setRequired(true))
                .addStringOption(option => option.setName('label').setDescription('Label for the button.').setRequired(true))
                .addStringOption(option => option.setName('emoji').setDescription('Emoji for the button.').setRequired(false))
                .addIntegerOption(option => 
                    option.setName('style')
                        .setDescription('Button style (1=Primary, 2=Secondary, 3=Success, 4=Danger). Default: 2')
                        .setRequired(false)
                        .addChoices(
                            { name: 'Primary (Blurple)', value: ButtonStyle.Primary },
                            { name: 'Secondary (Grey)', value: ButtonStyle.Secondary },
                            { name: 'Success (Green)', value: ButtonStyle.Success },
                            { name: 'Danger (Red)', value: ButtonStyle.Danger }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('remove')
                .setDescription('Remove a button from a reactrole message.')
                .addStringOption(option => option.setName('message_id').setDescription('The ID or Link of the message.').setRequired(true))
                .addStringOption(option => option.setName('custom_id').setDescription('The Unique ID of the button to remove.').setRequired(true))
        ),
    async execute(client, interaction) {
        if (!await isServerModOrAdmin(client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        let messageIdInput = interaction.options.getString('message_id');
        
        // Handle message link
        if (messageIdInput.includes('/')) {
            messageIdInput = messageIdInput.split('/').pop();
        }
        
        const messageId = messageIdInput;

        // Fetch the message
        let msg;
        try {
            msg = await interaction.channel.messages.fetch(messageId);
        } catch (error) {
            return interaction.reply({ content: "❌ Message not found in this channel.", flags: [MessageFlags.Ephemeral] });
        }

        if (msg.author.id !== client.user.id) {
            return interaction.reply({ content: "❌ I can only add buttons to my own messages.", flags: [MessageFlags.Ephemeral] });
        }

        const configKey = String(messageId);
        let currentConfig = rrStore.get(configKey);

        if (subcommand === 'add') {
            const role = interaction.options.getRole('role');
            const customId = interaction.options.getString('custom_id');
            const label = interaction.options.getString('label');
            const emoji = interaction.options.getString('emoji');
            const style = interaction.options.getInteger('style') || ButtonStyle.Secondary;

            if (!currentConfig) {
                currentConfig = {
                    guild: interaction.guild.id,
                    channel: interaction.channel.id,
                    message: messageId,
                    buttons: []
                };
            }

            // Check for duplicate custom_id
            if (currentConfig.buttons.some(b => b.custom_id === customId)) {
                return interaction.reply({ content: `❌ A button with ID '${customId}' already exists on this message.`, flags: [MessageFlags.Ephemeral] });
            }

            const newButton = {
                role: role.id,
                custom_id: customId,
                label: label,
                emoji: emoji,
                style: style,
                message: messageId,
                guild: interaction.guild.id,
                channel: interaction.channel.id
            };

            currentConfig.buttons.push(newButton);
            rrStore.set(configKey, currentConfig);

            // Update Message Components
            await updateMessageComponents(msg, currentConfig);
            await interaction.reply({ content: `✅ Added button for **${role.name}** to message.`, flags: [MessageFlags.Ephemeral] });

        } else if (subcommand === 'remove') {
            const customId = interaction.options.getString('custom_id');

            if (!currentConfig) {
                return interaction.reply({ content: "❌ No react role config found for this message.", flags: [MessageFlags.Ephemeral] });
            }

            const originalLength = currentConfig.buttons.length;
            currentConfig.buttons = currentConfig.buttons.filter(b => b.custom_id !== customId);

            if (currentConfig.buttons.length === originalLength) {
                return interaction.reply({ content: `❌ Button with ID '${customId}' not found.`, flags: [MessageFlags.Ephemeral] });
            }

            rrStore.set(configKey, currentConfig);

            // Update Message Components
            await updateMessageComponents(msg, currentConfig);
            await interaction.reply({ content: `✅ Removed button '${customId}'.`, flags: [MessageFlags.Ephemeral] });
        }
    },
};

// Helper function to reconstruct ActionRows from config
async function updateMessageComponents(message, config) {
    if (!config.buttons || config.buttons.length === 0) {
        await message.edit({ components: [] });
        return;
    }

    const rows = [];
    let currentRow = new ActionRowBuilder();
    
    // Discord allows max 5 buttons per row, max 5 rows.
    for (let i = 0; i < config.buttons.length; i++) {
        const btnConfig = config.buttons[i];
        
        const button = new ButtonBuilder()
            .setCustomId(btnConfig.custom_id)
            .setLabel(btnConfig.label)
            .setStyle(btnConfig.style);
            
        if (btnConfig.emoji) {
            button.setEmoji(btnConfig.emoji);
        }
        
        currentRow.addComponents(button);

        if (currentRow.components.length === 5) {
            rows.push(currentRow);
            currentRow = new ActionRowBuilder();
        }
    }

    if (currentRow.components.length > 0) {
        rows.push(currentRow);
    }

    await message.edit({ components: rows });
}
