const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('speak')
        .setDescription('Impersonate another user (requires Webhook permissions).')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('The user to impersonate.')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('message')
                .setDescription('The message to say.')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages), // Restrict to mods by default to prevent abuse
    async execute(client, interaction) {
        const targetUser = interaction.options.getUser('user');
        const content = interaction.options.getString('message');
        const channel = interaction.channel;

        // Check for Webhook permissions
        if (!channel.permissionsFor(client.user).has(PermissionFlagsBits.ManageWebhooks)) {
            return interaction.reply({ content: "I need `Manage Webhooks` permission to do this.", flags: [MessageFlags.Ephemeral] });
        }

        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        const displayName = member ? member.displayName : targetUser.username;
        const avatarUrl = targetUser.displayAvatarURL({ format: 'png', dynamic: true });

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            // Find or create a webhook
            const webhooks = await channel.fetchWebhooks();
            let webhook = webhooks.find(wh => wh.owner.id === client.user.id);

            if (!webhook) {
                webhook = await channel.createWebhook({
                    name: 'KatBot Proxy',
                    avatar: client.user.displayAvatarURL(),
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
            console.error("Speak command error:", error);
            await interaction.editReply({ content: "Failed to send webhook message." });
        }
    },
};
