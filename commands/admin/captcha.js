const { 
    SlashCommandBuilder, 
    PermissionFlagsBits, 
    MessageFlags, 
    ChannelType
} = require('discord.js');
const { JsonStore } = require('../../services/storage/json_store');
const { isServerModOrAdmin } = require('../../services/permissions/checks');

const configStore = new JsonStore('server_configs.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('captcha')
        .setDescription('Configure captcha verification.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub => 
            sub.setName('setup')
               .setDescription('Setup captcha verification.')
               .addRoleOption(o => o.setName('role').setDescription('Role to give after verification').setRequired(true))
               .addBooleanOption(o => o.setName('enabled').setDescription('Enable captcha?').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('autokick')
               .setDescription('Configure auto-kick for unverified members.')
               .addBooleanOption(o => o.setName('enabled').setDescription('Enable auto-kick?').setRequired(true))
               .addIntegerOption(o => o.setName('grace_period').setDescription('Minutes before kicking (default 15)').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('status')
               .setDescription('View current captcha configuration.')
        )
        .addSubcommand(sub => 
            sub.setName('send')
               .setDescription('Send the verification message with a button.')
               .addChannelOption(o => o.setName('channel').setDescription('Channel to send to').addChannelTypes(ChannelType.GuildText).setRequired(false))
               .addStringOption(o => o.setName('text').setDescription('Custom text for the message').setRequired(false))
        ),

    async execute(interaction) {
        if (!await isServerModOrAdmin(interaction.client, interaction)) {
            return interaction.reply({ content: "🚫 **Access Denied**: Moderators/Admins only.", flags: [MessageFlags.Ephemeral] });
        }

        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;
        let conf = configStore.get(guildId) || {};

        if (subcommand === 'setup') {
            const role = interaction.options.getRole('role');
            const enabled = interaction.options.getBoolean('enabled');

            conf.verified_role_id = role.id;
            conf.captcha_enabled = enabled;
            configStore.set(guildId, conf);

            await interaction.reply({ 
                content: `✅ **Captcha Setup Updated**
Role: ${role}
Enabled: ${enabled ? 'Yes' : 'No'}`, 
                flags: [MessageFlags.Ephemeral] 
            });
        } 
        else if (subcommand === 'autokick') {
            const enabled = interaction.options.getBoolean('enabled');
            const gracePeriod = interaction.options.getInteger('grace_period') || 15;

            conf.verification_enabled = enabled;
            conf.verification_grace_period = gracePeriod;
            configStore.set(guildId, conf);

            await interaction.reply({ 
                content: `✅ **Auto-kick Configured**
Enabled: ${enabled ? 'Yes' : 'No'}
Grace Period: ${gracePeriod} minutes`, 
                flags: [MessageFlags.Ephemeral] 
            });
        }
        else if (subcommand === 'status') {
            const role = conf.verified_role_id ? `<@&${conf.verified_role_id}>` : 'None';
            const captcha = conf.captcha_enabled ? 'Enabled' : 'Disabled';
            const autokick = conf.verification_enabled ? 'Enabled' : 'Disabled';
            const grace = conf.verification_grace_period || 15;

            await interaction.reply({ 
                content: `🛡️ **Captcha Status**
- **Verified Role:** ${role}
- **Captcha:** ${captcha}
- **Auto-kick:** ${autokick} (${grace}m)`,
                flags: [MessageFlags.Ephemeral] 
            });
        }
        else if (subcommand === 'send') {
            const channel = interaction.options.getChannel('channel') || interaction.channel;
            const customText = interaction.options.getString('text') || "Click the button below to verify and gain access to the server!";
            const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

            if (!conf.verified_role_id) {
                return interaction.reply({ content: "❌ Please setup a verified role first using `/captcha setup`.", flags: [MessageFlags.Ephemeral] });
            }

            const row = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId(`verify_btn_${conf.verified_role_id}`)
                        .setLabel('Verify')
                        .setStyle(ButtonStyle.Success)
                );

            try {
                await channel.send({
                    content: `🛡️ **Server Verification**\n${customText}`,
                    components: [row]
                });
                await interaction.reply({ content: `✅ Verification message sent to ${channel}.`, flags: [MessageFlags.Ephemeral] });
            } catch (error) {
                await interaction.reply({ content: `❌ Failed to send message to ${channel}. Check my permissions.`, flags: [MessageFlags.Ephemeral] });
            }
        }
    }
};
