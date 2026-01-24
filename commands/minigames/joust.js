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
        .setName('joust')
        .setDescription('Enter a Dumpster Jousting match against the bot!'),
    async execute(client, interaction) {
        
        // 1. The Setup - Flavor Text & Loadout Options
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
            .setColor(0x8B4513); // Saddle Brown (looks kinda muddy/trashy)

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

        // Send the initial interactive message
        const response = await interaction.reply({
            embeds: [embed],
            components: [row],
            flags: [MessageFlags.Ephemeral] // Keep it private so others don't steal the turn? Or public? Let's go Ephemeral for user vs bot to avoid spam.
        });

        // 2. Collector - Waiting for User Input
        const collector = response.createMessageComponentCollector({ 
            componentType: ComponentType.StringSelect, 
            time: 60000 // 1 minute to choose
        });

        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: "This isn't your joust!", flags: [MessageFlags.Ephemeral] });
            }

            const selection = i.values[0];
            const playerWeapon = weapons.find(w => w.value === selection);
            
            // Bot Logic - Random Choice
            const botWeapon = weapons[Math.floor(Math.random() * weapons.length)];

            // 3. Combat Logic (Simple Rock-Paper-Scissors style for flavor, but mostly RNG for fun)
            // Logic: 
            // - Pipe beats Fish (Force vs Flimsy)
            // - Fish beats Banana (Smell distracts focus?) - stretching it
            // - Banana beats Pipe (Trip hazard)
            // - Lid is defensive - ties or minor loss/win depending on RNG.
            
            // Actually, let's just do weighted RNG for chaos.
            let outcome = '';
            let winner = ''; // 'player', 'bot', 'draw'
            
            // Base Roll (0-100)
            const playerRoll = Math.floor(Math.random() * 100);
            const botRoll = Math.floor(Math.random() * 100);

            // Flavor text generator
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

            // Determine Winner based on rolls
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

            // 4. Update the Message with Results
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
                interaction.editReply({ content: 'Joust cancelled (timed out).', components: [] });
            }
        });
    },
};
