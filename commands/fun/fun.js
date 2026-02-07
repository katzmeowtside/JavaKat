const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ComponentType
} = require('discord.js');

// Services
const { genAITextClient } = require('../../services/Google/client');
const { get_text_model } = require('../../services/ai/engine');
const { logError } = require('../../services/logging/file_logger');

// Data
const tarotData = require('../../data/tarot/thoth_tarot_data.json');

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
            sub.setName('mock').setDescription('Mock a user.')
               .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
        )
        .addSubcommand(sub => 
            sub.setName('speak').setDescription('Impersonate (Mod Only).')
               .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
               .addStringOption(o => o.setName('message').setDescription('Content').setRequired(true))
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
        )
        .addSubcommandGroup(group => 
            group.setName('game').setDescription('Mini-games.')
                .addSubcommand(sub => sub.setName('joust').setDescription('Dumpster Joust.'))
                .addSubcommand(sub => sub.setName('dive').setDescription('Dumpster Dive.'))
                .addSubcommand(sub => sub.setName('spin').setDescription('Slots.'))
                .addSubcommand(sub => sub.setName('hangman').setDescription('Play a game of Hangman.'))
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
                const res = await genAITextClient.models.generateContent({ 
                    model: get_text_model(), 
                    systemInstruction: sysPrompt,
                    contents: [{ role: 'user', parts: [{ text: "Roast them." }] }]
                });
                await interaction.editReply(`${target} ${res.text}`);
            } catch (e) {
                await interaction.editReply("Failed to roast.");
            }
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
        else if (group === 'game') {
            if (subcommand === 'joust') await handleJoust(interaction);
            else if (subcommand === 'dive') await handleDive(interaction);
            else if (subcommand === 'spin') await handleSpin(interaction);
            else if (subcommand === 'hangman') await handleHangman(interaction);
        }
    }
};

// --- GAMES ---
async function handleJoust(interaction) {
    const weapons = [
        { label: 'Rusty Pipe', value: 'pipe', emoji: '🔧' },
        { label: 'Banana Peel', value: 'banana', emoji: '🍌' },
        { label: 'Dead Fish', value: 'fish', emoji: '🐟' },
        { label: 'Trash Lid', value: 'lid', emoji: '🛡️' }
    ];
    const embed = new EmbedBuilder().setTitle('🗑️ Dumpster Joust').setColor(0x8B4513).setDescription("Choose your weapon!");
    const menu = new StringSelectMenuBuilder().setCustomId('joust').addOptions(weapons.map(w => new StringSelectMenuOptionBuilder().setLabel(w.label).setValue(w.value).setEmoji(w.emoji)));
    const res = await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)], flags: [MessageFlags.Ephemeral] });
    
    const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 60000 });
    col.on('collect', async i => {
        const pW = weapons.find(w => w.value === i.values[0]);
        const bW = weapons[Math.floor(Math.random()*weapons.length)];
        const pR = Math.random();
        const win = pR > 0.5 ? 'player' : 'bot';
        
        const resEmbed = new EmbedBuilder()
            .setTitle(win === 'player' ? 'Victory!' : 'Defeat!')
            .setDescription(`You used **${pW.label}**. Bot used **${bW.label}**.\n${win==='player' ? 'You knocked him into the trash!' : 'You got launched out of your cart!'}`)
            .setColor(win==='player' ? 0x00FF00 : 0xFF0000);
        await i.update({ embeds: [resEmbed], components: [] });
    });
}

async function handleDive(interaction) {
    const locs = [{l:'Pizza Alley',v:'pizza',e:'🍕'},{l:'Tech Bin',v:'tech',e:'💻'},{l:'Wizard Tower',v:'magic',e:'🔮'},{l:'Rich House',v:'rich',e:'💎'}];
    const embed = new EmbedBuilder().setTitle('🦝 Dumpster Dive').setColor(0x556B2F).setDescription("Where to dive?");
    const menu = new StringSelectMenuBuilder().setCustomId('dive').addOptions(locs.map(l => new StringSelectMenuOptionBuilder().setLabel(l.l).setValue(l.v).setEmoji(l.e)));
    const res = await interaction.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)], flags: [MessageFlags.Ephemeral] });
    
    const col = res.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 60000 });
    col.on('collect', async i => {
        const items = ['Old Shoe', 'Half Eaten Taco', 'Shiny Rock', 'Cursed Amulet', 'Gold Coin', 'Rat'];
        const item = items[Math.floor(Math.random()*items.length)];
        const resEmbed = new EmbedBuilder().setTitle('Dive Result').setDescription(`You found: **${item}**!`).setColor(0x00AE86);
        await i.update({ embeds: [resEmbed], components: [] });
    });
}

async function handleSpin(interaction) {
    const e = ['🍒','🍋','🍇','🔔','💎','7️⃣'];
    const r = [e[Math.floor(Math.random()*e.length)], e[Math.floor(Math.random()*e.length)], e[Math.floor(Math.random()*e.length)]];
    const win = r[0]===r[1] && r[1]===r[2];
    const embed = new EmbedBuilder().setTitle('🎰 Slots').setDescription(`[ ${r.join(' | ')} ]\n${win ? 'WINNER!' : 'Lost.'}`).setColor(win?0xFFD700:0xFF0000);
    await interaction.reply({ embeds: [embed] });
}

async function handleHangman(interaction) {
    const words = ['JAVAKAT', 'DISCORD', 'NODEJS', 'JAVASCRIPT', 'DUMPSTER', 'RACCOON', 'WHISKERS', 'MEOW', 'CATNIP', 'SCRATCH'];
    const word = words[Math.floor(Math.random() * words.length)];
    let guessed = [];
    let lives = 6;

    const getDisplay = () => {
        return word.split('').map(l => guessed.includes(l) ? l : '\\_').join(' ');
    };

    const getEmbed = (status = 'Guess a letter!') => {
        return new EmbedBuilder()
            .setTitle('🐱 Hangman')
            .setDescription(`**${getDisplay()}**\n\nLives: ${'❤️'.repeat(lives)}${'🖤'.repeat(6 - lives)}\nGuessed: ${guessed.join(', ') || 'None'}\n\n${status}`)
            .setColor(lives > 2 ? 0x00FF00 : 0xFF0000);
    };

    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const getMenu = () => {
        const options = alphabet
            .filter(l => !guessed.includes(l))
            .map(l => new StringSelectMenuOptionBuilder().setLabel(l).setValue(l));
        
        if (options.length === 0) return null;

        return new StringSelectMenuBuilder()
            .setCustomId('hangman_chars')
            .setPlaceholder('Pick a letter...')
            .addOptions(options.slice(0, 25)); // Discord limit
    };

    const row = new ActionRowBuilder().addComponents(getMenu());
    const response = await interaction.reply({ 
        embeds: [getEmbed()], 
        components: [row]
    });

    const collector = response.createMessageComponentCollector({ 
        componentType: ComponentType.StringSelect, 
        time: 120000 
    });

    collector.on('collect', async i => {
        if (i.user.id !== interaction.user.id) {
            return i.reply({ content: "This isn't your game!", flags: [MessageFlags.Ephemeral] });
        }

        const char = i.values[0];
        guessed.push(char);

        let status = 'Keep going!';
        if (!word.includes(char)) {
            lives--;
            status = `Nope! No **${char}**.`;
        } else {
            status = `Yes! **${char}** is in there.`;
        }

        const isWin = word.split('').every(l => guessed.includes(l));
        const isLoss = lives <= 0;

        if (isWin || isLoss) {
            collector.stop(isWin ? 'win' : 'loss');
            const finalEmbed = new EmbedBuilder()
                .setTitle(isWin ? '🎉 Victory!' : '💀 Game Over')
                .setDescription(`The word was: **${word}**\n\n${isWin ? 'You saved the kitty!' : 'The kitty is sad.'}`)
                .setColor(isWin ? 0x00FF00 : 0xFF0000);
            await i.update({ embeds: [finalEmbed], components: [] });
        } else {
            const nextMenu = getMenu();
            const nextRow = nextMenu ? [new ActionRowBuilder().addComponents(nextMenu)] : [];
            await i.update({ embeds: [getEmbed(status)], components: nextRow });
        }
    });

    collector.on('end', async (collected, reason) => {
        if (reason === 'time') {
            await interaction.editReply({ content: 'Game timed out.', components: [] });
        }
    });
}
