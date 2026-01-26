const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    MessageFlags, 
    PermissionFlagsBits 
} = require('discord.js');
const path = require('path');

// Services
const { genAITextClient } = require('../../services/Google/client');
const { get_text_model, get_creator_id } = require('../../services/ai/engine');
const { convoKey } = require('../../services/ai/prompt_builder');
const { logError } = require('../../services/logging/file_logger');
const { sendErrorLog } = require('../../services/logging/logger');
const { InspirePromptGen } = require('../../services/inspire/prompt_gen.js');
const { getUserCapabilities } = require('../../services/permissions/paywall');

// Data
const tarotData = require('../../data/tarot/thoth_tarot_data.json');
const inspireGen = new InspirePromptGen(path.join(__dirname, '..', '..', 'data', 'inspire', 'state.json'));

// Witch Constants
const MAJOR_ARCANA = tarotData["Major Arcana"] || [];
const MINOR_ARCANA = tarotData["Minor Arcana"] || {};
const FULL_DECK = [...MAJOR_ARCANA, ...(MINOR_ARCANA["Cups"]||[]), ...(MINOR_ARCANA["Disks"]||[]), ...(MINOR_ARCANA["Swords"]||[]), ...(MINOR_ARCANA["Wands"]||[])];

function drawCards(count) {
    const shuffled = [...FULL_DECK].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count).map(card => ({
        ...card,
        orientation: Math.random() < 0.5 ? "Upright" : "Reversed"
    }));
}

function getCardName(card) {
    if (card.title && card.title !== "Unknown Title") return card.title;
    if (card.url) return card.url.split('/').filter(p=>p).pop().replace(/-/g, ' ');
    return "Unknown Card";
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fun')
        .setDescription('Fun and interactive commands.')
        .addSubcommand(sub => 
            sub.setName('roast').setDescription('Roast a user.')
               .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
               .addStringOption(o => o.setName('intensity').setDescription('Intensity').setRequired(true)
                   .addChoices({ name: 'Light', value: 'light' }, { name: 'Medium', value: 'medium' }, { name: 'Brutal', value: 'brutal' }))
        )
        .addSubcommand(sub => 
            sub.setName('redo').setDescription('Regenerate last AI response.')
        )
        .addSubcommand(sub => 
            sub.setName('rewind').setDescription('Rewind conversation history.')
               .addIntegerOption(o => o.setName('turns').setDescription('Turns (default 1)').setRequired(false))
        )
        .addSubcommand(sub => 
            sub.setName('mock').setDescription('Mock a user.')
               .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('speak').setDescription('Impersonate (Mod Only).')
               .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
               .addStringOption(o => o.setName('message').setDescription('Content').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('inspire').setDescription('Get prompt idea.')
               .addStringOption(o => o.setName('detail').setDescription('Detail level').setRequired(false)
                   .addChoices({ name: 'Low', value: '1' }, { name: 'Medium', value: '2' }, { name: 'High', value: '3' }))
        )
        .addSubcommandGroup(group => 
            group.setName('witch').setDescription('Witchcraft tools.')
                .addSubcommand(sub => sub.setName('ground').setDescription('Grounding exercise.'))
                .addSubcommand(sub => sub.setName('sigil').setDescription('Sigil prompt.')
                    .addStringOption(o => o.setName('intent').setDescription('Intent').setRequired(false)))
                .addSubcommand(sub => sub.setName('tarot').setDescription('Tarot reading.')
                    .addStringOption(o => o.setName('question').setDescription('Question').setRequired(false))
                    .addStringOption(o => o.setName('spread').setDescription('Spread').setRequired(false)
                        .addChoices({ name: 'Single', value: 'single' }, { name: '3 Card', value: 'spread_3' }, { name: 'Celtic Cross', value: 'celtic_cross' }, { name: 'Yes/No', value: 'yesno' })))
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const group = interaction.options.getSubcommandGroup();

        if (subcommand === 'roast') {
            if (!genAITextClient) return interaction.reply({ content: "AI offline.", flags: [MessageFlags.Ephemeral] });
            const target = interaction.options.getUser('user');
            const intensity = interaction.options.getString('intensity');
            await interaction.deferReply();
            
            let promptStyle = intensity === 'brutal' ? "ruthless, emotionally damaging" : (intensity === 'medium' ? "sarcastic, witty" : "playful, teasing");
            const sysPrompt = `Roast ${target.username}. Level: ${promptStyle}. Short and punchy.`;
            
            try {
                const model = genAITextClient.getGenerativeModel({ model: get_text_model(), systemInstruction: sysPrompt });
                const res = await model.generateContent("Roast them.");
                await interaction.editReply(`${target} ${res.response.text()}`);
            } catch (e) {
                await interaction.editReply("Failed to roast.");
            }
        }
        else if (subcommand === 'redo') {
            const key = convoKey(interaction);
            const history = interaction.client.history.get(key);
            if (!history || history.length < 2) return interaction.reply({ content: "Nothing to redo.", flags: [MessageFlags.Ephemeral] });
            
            if (history[history.length - 1].role === "assistant") history.pop();
            const lastUserMsg = history.pop();
            
            await interaction.deferReply();
            const msgObj = { author: interaction.user, channel: interaction.channel, guild: interaction.guild, content: lastUserMsg.content, attachments: new Map() };
            
            await interaction.client.generateAIResponse(msgObj, lastUserMsg.content, [], history, get_creator_id() === interaction.user.id, interaction.guild ? interaction.guild.id : "dm");
            await interaction.editReply("Redone.");
        }
        else if (subcommand === 'rewind') {
            const turns = interaction.options.getInteger('turns') || 1;
            const key = convoKey(interaction);
            const history = interaction.client.history.get(key);
            if (!history || history.length === 0) return interaction.reply({ content: "No history.", flags: [MessageFlags.Ephemeral] });
            
            let removed = 0;
            for(let i=0; i<turns*2; i++) { if(history.length>0) { history.pop(); removed++; } else break; }
            await interaction.reply({ content: `Rewound ${Math.floor(removed/2)} turns.`, flags: [MessageFlags.Ephemeral] });
        }
        else if (subcommand === 'mock') {
            const target = interaction.options.getUser('user');
            if (target.id === interaction.client.user.id) return interaction.reply({ content: "No.", flags: [MessageFlags.Ephemeral] });
            const dur = 60000;
            interaction.client.mockingState.set(target.id, Date.now() + dur);
            await interaction.reply({ content: `Mocking ${target.username} for 1m.`, flags: [MessageFlags.Ephemeral] });
            setTimeout(() => { if(interaction.client.mockingState.get(target.id) <= Date.now() + 1000) interaction.client.mockingState.delete(target.id); }, dur);
        }
        else if (subcommand === 'speak') {
            // Mod check? "setDefaultMemberPermissions" handles it mostly, but let's recheck perms?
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
        else if (subcommand === 'inspire') {
            const target = interaction.member || interaction.user;
            const caps = await getUserCapabilities(target);
            let lvl = parseInt(interaction.options.getString('detail') || '1');
            
            // Perm check
            if (lvl === 3 && !caps.features.has("detailed_prompts") && !caps.is_creator) return interaction.reply({ content: "Premium required.", flags: [MessageFlags.Ephemeral] });
            
            const p = inspireGen.uniquePrompt(lvl);
            await interaction.reply(p);
        }
        else if (group === 'witch') {
            if (subcommand === 'ground') {
                const ex = ["Name 5 things you see", "Name 4 things you feel", "Name 3 things you hear"][Math.floor(Math.random()*3)];
                await interaction.reply(`🜂 Grounding: ${ex}`);
            } else if (subcommand === 'sigil') {
                const intent = interaction.options.getString('intent') || "your intent";
                await interaction.reply(`🜂 **Sigil:** Focus on "${intent}". Remove vowels, combine letters, simplify.`);
            } else if (subcommand === 'tarot') {
                const q = interaction.options.getString('question');
                const spread = interaction.options.getString('spread') || 'yesno';
                
                if (spread === 'yesno') {
                    const ans = ["Yes", "No", "Maybe", "Unclear"][Math.floor(Math.random()*4)];
                    return interaction.reply(`🜂 **Oracle:** ${ans}`);
                }
                
                const count = spread === 'celtic_cross' ? 10 : (spread === 'spread_3' ? 3 : 1);
                const cards = drawCards(count);
                const embed = new EmbedBuilder().setColor('#9b59b6').setTitle(`🜂 ${spread === 'single' ? 'Single Card' : (spread === 'spread_3' ? 'Three Card' : 'Celtic Cross')}`);
                if (q) embed.setAuthor({ name: `Q: ${q}`, iconURL: interaction.user.displayAvatarURL() });
                
                cards.forEach((c, i) => {
                    const name = getCardName(c);
                    embed.addFields({ name: `Card ${i+1}`, value: `${name} (${c.orientation})`, inline: true });
                });
                
                await interaction.reply({ embeds: [embed] });
            }
        }
    }
};
