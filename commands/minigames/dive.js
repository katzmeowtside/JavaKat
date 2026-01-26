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
        .setName('dive')
        .setDescription('Go dumpster diving for treasure!'),
    async execute(interaction) {
        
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
            .setColor(0x556B2F); // Dark Olive Green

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
            
            // Loot Tables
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
            
            let color = 0x808080; // Gray
            if (foundItem.value === 'Rare') color = 0x0000FF; // Blue
            if (foundItem.value === 'Legendary') color = 0xFFD700; // Gold
            if (foundItem.value === 'Danger') color = 0xFF0000; // Red

            const resultEmbed = new EmbedBuilder()
                .setTitle(`Dive Result: ${location.label}`)
                .setDescription(`You rummage through the trash... and find:\n\n# ${foundItem.emoji} **${foundItem.name}**\n*${foundItem.desc}*`)
                .addFields({ name: 'Rarity', value: foundItem.value, inline: true })
                .setColor(color);

            await i.update({ embeds: [resultEmbed], components: [] });
            collector.stop();
        });
    },
};
