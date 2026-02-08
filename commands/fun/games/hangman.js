const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ComponentType, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('hangman')
        .setDescription('Play a game of Hangman.'),

    async execute(interaction) {
        const words = ['JAVAKAT', 'DISCORD', 'NODEJS', 'JAVASCRIPT', 'DUMPSTER', 'RACCOON', 'WHISKERS', 'MEOW', 'CATNIP', 'SCRATCH'];
        const word = words[Math.floor(Math.random() * words.length)];
        let guessed = [];
        let lives = 6;

        const getDisplay = () => {
            return word.split('').map(l => guessed.includes(l) ? l : '\_').join(' ');
        };

        const getEmbed = (status = 'Guess a letter!') => {
            return new EmbedBuilder()
                .setTitle('🐱 Hangman')
                .setDescription(`**${getDisplay()}**

Lives: ${'❤️'.repeat(lives)}${'🖤'.repeat(6 - lives)}
Guessed: ${guessed.join(', ') || 'None'}

${status}`)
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
                    .setDescription(`The word was: **${word}**

${isWin ? 'You saved the kitty!' : 'The kitty is sad.'}`)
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
};
