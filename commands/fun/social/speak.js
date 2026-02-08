const { SlashCommandBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('speak')
        .setDescription('Impersonate (Mod Only).')
        .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
        .addStringOption(o => o.setName('message').setDescription('Content').setRequired(true)),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) return interaction.reply({ content: "Mods only.", flags: [MessageFlags.Ephemeral] });
        
        const target = interaction.options.getUser('user');
        const msg = interaction.options.getString('message');
        const member = await interaction.guild.members.fetch(target.id).catch(()=>null);
        
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        try {
            const webhooks = await interaction.channel.fetchWebhooks();
            let wh = webhooks.find(w => w.owner.id === interaction.client.user.id) || await interaction.channel.createWebhook({ name: 'KatBot Proxy', avatar: interaction.client.user.displayAvatarURL() });
            await wh.send({ content: msg, username: member ? member.displayName : target.username, avatarURL: target.displayAvatarURL({ extension: 'png' }), allowedMentions: { parse: [] } });
            await interaction.editReply("Sent.");
        } catch(e) { await interaction.editReply("Failed."); }
    }
};
