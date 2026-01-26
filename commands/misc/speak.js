const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('speak')
        .setDescription('Impersonate another user.')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to impersonate.')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The message to say.')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // Restrict to mods by default to prevent abuse
    async execute(interaction) {
        if (!interaction.guild) {
            return interaction.reply({ content: "This command can only be used in a server.", flags: [MessageFlags.Ephemeral] });
        }

        const targetUser = interaction.options.getUser('user');
        const content = interaction.options.getString('message');
        let channel = interaction.channel;

        if (!channel) {
            try {
                channel = await interaction.guild.channels.fetch(interaction.channelId);
            } catch (err) {
                return interaction.reply({ content: "Failed to access channel information.", flags: [MessageFlags.Ephemeral] });
            }
        }

        // Check for Webhook permissions
        if (!channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageWebhooks)) {
            return interaction.reply({ content: "I need `Manage Webhooks` permission to do this.", flags: [MessageFlags.Ephemeral] });
        }

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        const displayName = member ? member.displayName : targetUser.username;
        const avatarUrl = targetUser.displayAvatarURL({ extension: 'png' });

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            // Find or create a webhook
            const webhooks = await channel.fetchWebhooks();
            let webhook = webhooks.find(wh => wh.owner.id === interaction.client.user.id);

            if (!webhook) {
                webhook = await channel.createWebhook({
                    name: 'KatBot Proxy',
                    avatar: interaction.client.user.displayAvatarURL(),
                });
            }

            // Send the message
            await webhook.send({
                content: content,
                username: displayName,
                avatarURL: avatarUrl,
                allowedMentions: { parse: [] } // Prevent mass pings via impersonation
            });

            await interaction.editReply({ content: `✅ Sent message as **${displayName}**.` });

        } catch (error) {
            logError(error, `Speak Error | User: ${interaction.user.tag} (${interaction.user.id})`);
            await sendErrorLog(interaction.client, error, interaction);
            await interaction.editReply({ content: "Failed to send webhook message." });
        }
    },
};
