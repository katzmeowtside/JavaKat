const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder, 
    ComponentType,
    MessageFlags
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('minigame')
        .setDescription('Play a mini-game with the bot.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('joust')
                .setDescription('Enter a Dumpster Jousting match against the bot!')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('dive')
                .setDescription('Go dumpster diving for treasure!')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('spin')
                .setDescription('Play the emoji slot machine!')
        ),
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'joust') {
            await handleJoust(interaction);
        } else if (subcommand === 'dive') {
            await handleDive(interaction);
        } else if (subcommand === 'spin') {
            await handleSpin(interaction);
        }
    },
};

// --- Game Handlers ---

async function handleJoust(interaction) {
    const weapons = [
        { label: 'Rusty Pipe Lance', description: 'Heavy, brutal, and covered in tetanus.', value: 'pipe', emoji: '🔧' },
        { label: 'Banana Peel Flail', description: 'Slippery and unpredictable.', value: 'banana', emoji: '🍌' },
        { label: 'Dead Fish Sword', description: 'Psychological warfare via smell.', value: 'fish', emoji: '🐟' },
        { label: 'Trash Can Lid Shield', description: 'The ultimate defense.', value: 'lid', emoji: '🛡️' }
    ];

    const embed = new EmbedBuilder()
        .setTitle('🗑️ Dumpster Jousting: Preparation Phase')
        .setDescription(
            "You mount your trusty **Shopping Cart Steed**. The wheels wobble threateningly.\n\n" +
            "**Choose your weapon!**\n" +
            "Your opponent, **Sir Scraps-a-Lot** (the bot), is revving his motorized dumpster engine..."
        )
        .setColor(0x8B4513);

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('joust_weapon')
        .setPlaceholder('Select your trash weapon...')
        .addOptions(
            weapons.map(w => 
                new StringSelectMenuOptionBuilder()
                    .setLabel(w.label)
                    .setDescription(w.description)
                    .setValue(w.value)
                    .setEmoji(w.emoji)
            )
        );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    const response = await interaction.reply({
        embeds: [embed],
        components: [row],
        flags: [MessageFlags.Ephemeral]
    });

    const collector = response.createMessageComponentCollector({ 
        componentType: ComponentType.StringSelect, 
        time: 60000 
    });

    collector.on('collect', async i => {
        if (i.user.id !== interaction.user.id) {
            return i.reply({ content: "This isn't your joust!", flags: [MessageFlags.Ephemeral] });
        }

        const selection = i.values[0];
        const playerWeapon = weapons.find(w => w.value === selection);
        const botWeapon = weapons[Math.floor(Math.random() * weapons.length)];

        let outcome = '';
        let winner = '';
        
        const playerRoll = Math.floor(Math.random() * 100);
        const botRoll = Math.floor(Math.random() * 100);

        const narratives = {
            pipe: { attack: "swing your Rusty Pipe with reckless abandon", hit: "CLANG! It dents metal!" },
            banana: { attack: "spin the Banana Peel Flail wildly", hit: "SPLAT! It sticks to their face!" },
            fish: { attack: "thrust the Dead Fish Sword forward", hit: "SQUISH! The smell is unbearable!" },
            lid: { attack: "hunker down behind your Trash Can Lid", hit: "THUD! Blocked!" }
        };

        const mountAction = [
            "Your shopping cart hits a pebble and goes airborne!",
            "You drift around a pile of garbage bags!",
            "Your steed squeaks violently as you charge!",
            "You kick off the ground for extra speed!"
        ];

        const botAction = mountAction[Math.floor(Math.random() * mountAction.length)];
        const playerActionDesc = mountAction[Math.floor(Math.random() * mountAction.length)];

        if (playerRoll > botRoll) {
            winner = 'player';
            outcome = `**VICTORY!**\n\n` +
                `You ${narratives[playerWeapon.value].attack}.\n` +
                `> *${playerActionDesc}*\n\n` +
                `Sir Scraps-a-Lot tried to ${narratives[botWeapon.value].attack}, but he was too slow!\n` +
                `**Result:** ${narratives[playerWeapon.value].hit} You knock him into a pile of diapers!`;
        } else if (botRoll > playerRoll) {
            winner = 'bot';
            outcome = `**DEFEAT!**\n\n` +
                `Sir Scraps-a-Lot decides to ${narratives[botWeapon.value].attack}.\n` +
                `> *${botAction}*\n\n` +
                `You tried to ${narratives[playerWeapon.value].attack}, but you missed!\n` +
                `**Result:** ${narratives[botWeapon.value].hit} You are launched out of your cart!`;
        } else {
            winner = 'draw';
            outcome = `**DRAW!**\n\n` +
                `Both of you charge head-on!\n` +
                `**CRASH!**\n` +
                `Your weapons collide in a shower of sparks and slime. You both wobble but stay upright.`;
        }

        const resultEmbed = new EmbedBuilder()
            .setTitle(`🏁 Joust Result: ${winner === 'player' ? 'You Won!' : (winner === 'bot' ? 'You Lost!' : 'It\'s a Tie!')}`)
            .setDescription(outcome)
            .addFields(
                { name: 'Your Loadout', value: `${playerWeapon.emoji} ${playerWeapon.label}`, inline: true },
                { name: 'Bot Loadout', value: `${botWeapon.emoji} ${botWeapon.label}`, inline: true },
                { name: 'Rolls', value: `You: **${playerRoll}** | Bot: **${botRoll}**`, inline: true }
            )
            .setColor(winner === 'player' ? 0x00FF00 : (winner === 'bot' ? 0xFF0000 : 0xFFFF00));

        await i.update({ embeds: [resultEmbed], components: [] });
        collector.stop();
    });

    collector.on('end', collected => {
        if (collected.size === 0) {
            interaction.editReply({ content: 'Joust cancelled (timed out).', components: [] }).catch(() => {});
        }
    });
}

async function handleDive(interaction) {
    const locations = [
        { label: 'Pizza Joint Alley', description: 'Greasy, cheesy, and potentially delicious.', value: 'pizza', emoji: '🍕' },
        { label: 'Tech Store Bin', description: 'Wires, sparks, and broken dreams.', value: 'tech', emoji: '💻' },
        { label: 'Wizard Tower Disposal', description: 'Glowing ooze and cursed artifacts.', value: 'magic', emoji: '🔮' },
        { label: 'Rich Neighborhood', description: 'High quality refuse.', value: 'rich', emoji: '💎' }
    ];

    const embed = new EmbedBuilder()
        .setTitle('🦝 Dumpster Diving Expedition')
        .setDescription(
            "You put on your gloves and prepare to dive.\n\n" +
            "**Where do you want to search?**\n" +
            "Different locations hold different treasures (and dangers)..."
        )
        .setColor(0x556B2F);

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('dive_location')
        .setPlaceholder('Select a dumpster...')
        .addOptions(
            locations.map(l => 
                new StringSelectMenuOptionBuilder()
                    .setLabel(l.label)
                    .setDescription(l.description)
                    .setValue(l.value)
                    .setEmoji(l.emoji)
            )
        );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    const response = await interaction.reply({
        embeds: [embed],
        components: [row],
        flags: [MessageFlags.Ephemeral]
    });

    const collector = response.createMessageComponentCollector({ 
        componentType: ComponentType.StringSelect, 
        time: 60000 
    });

    collector.on('collect', async i => {
        if (i.user.id !== interaction.user.id) {
            return i.reply({ content: "Get your own dumpster!", flags: [MessageFlags.Ephemeral] });
        }

        const selection = i.values[0];
        const location = locations.find(l => l.value === selection);
        
        const lootTable = {
            pizza: [
                { name: 'Half-eaten Pepperoni Slice', value: 'Common', emoji: '🍕', desc: "It's still warm!" },
                { name: 'Soggy Breadsticks', value: 'Trash', emoji: '🍞', desc: "Eww." },
                { name: 'Unopened Marinara Sauce', value: 'Rare', emoji: '🥫', desc: "The holy grail of dips." },
                { name: 'Angry Raccoon', value: 'Danger', emoji: '🦝', desc: "You disturb a local resident. He bites you." }
            ],
            tech: [
                { name: 'Tangled Cables', value: 'Common', emoji: '🔌', desc: "You'll never untangle these." },
                { name: 'Broken Keyboard (Missing Spacebar)', value: 'Common', emoji: '⌨️', desc: "No space for you." },
                { name: 'Mint Condition GPU (Box Only)', value: 'Trash', emoji: '📦', desc: "Cruel joke." },
                { name: 'Old Hard Drive', value: 'Rare', emoji: '💾', desc: "It contains 500GB of cat memes." }
            ],
            magic: [
                { name: 'Glowing Green Slime', value: 'Common', emoji: '🧪', desc: "It tingles." },
                { name: 'Discarded Wand', value: 'Rare', emoji: '🪄', desc: "It only casts 'Summon Pigeon'." },
                { name: 'Cursed Amulet', value: 'Danger', emoji: '🧿', desc: "You feel an overwhelming urge to dance." },
                { name: 'Scroll of Truth', value: 'Legendary', emoji: '📜', desc: "You read it. It says 'You spend too much time on Discord'." }
            ],
            rich: [
                { name: 'Designer Shoe (Left Only)', value: 'Common', emoji: '👠', desc: "Fancy." },
                { name: 'Slightly Scratched Mirror', value: 'Common', emoji: '🪞', desc: "You look great." },
                { name: 'Bag of Cash', value: 'Legendary', emoji: '💰', desc: "Wait, this is Monopoly money." },
                { name: 'Security Guard', value: 'Danger', emoji: '👮', desc: "Hey! Scram!" }
            ]
        };

        const lootList = lootTable[selection];
        const foundItem = lootList[Math.floor(Math.random() * lootList.length)];
        
        let color = 0x808080;
        if (foundItem.value === 'Rare') color = 0x0000FF;
        if (foundItem.value === 'Legendary') color = 0xFFD700;
        if (foundItem.value === 'Danger') color = 0xFF0000;

        const resultEmbed = new EmbedBuilder()
            .setTitle(`Dive Result: ${location.label}`)
            .setDescription(`You rummage through the trash... and find:\n\n# ${foundItem.emoji} **${foundItem.name}**\n*${foundItem.desc}*`)
            .addFields({ name: 'Rarity', value: foundItem.value, inline: true })
            .setColor(color);

        await i.update({ embeds: [resultEmbed], components: [] });
        collector.stop();
    });
}

async function handleSpin(interaction) {
    const emojis = ['🍒', '🍋', '🍇', '🍉', '🔔', '💎', '7️⃣'];
    
    const row1 = [
        emojis[Math.floor(Math.random() * emojis.length)],
        emojis[Math.floor(Math.random() * emojis.length)],
        emojis[Math.floor(Math.random() * emojis.length)]
    ];

    const isWin = row1[0] === row1[1] && row1[1] === row1[2];
    const isJackpot = isWin && row1[0] === '7️⃣';

    let resultText = "Better luck next time!";
    let color = 0xFF0000;

    if (isJackpot) {
        resultText = "🎉 **JACKPOT!** 🎉 You won the grand prize!";
        color = 0xFFD700;
    } else if (isWin) {
        resultText = "✨ **WINNER!** ✨ Nice spin!";
        color = 0x00FF00;
    } else if (row1[0] === row1[1] || row1[1] === row1[2] || row1[0] === row1[2]) {
            resultText = "So close! Two of a kind.";
            color = 0xFFFF00;
    }

    const embed = new EmbedBuilder()
        .setTitle('🎰 JavaKat Slots 🎰')
        .setDescription(`
        **[ ${row1[0]} | ${row1[1]} | ${row1[2]} ]**
        
        ${resultText}
        `)
        .setColor(color)
        .setFooter({ text: 'No refunds on tokens inserted.' });

    await interaction.reply({ embeds: [embed] });
}
