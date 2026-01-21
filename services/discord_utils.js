const sendLargeMessageService = async (message, text) => {
    if (text.length <= 2000) {
        await message.reply({ content: text, allowedMentions: { repliedUser: false } });
    } else {
        const chunkSize = 1900; // Leave some room for markdown and other things
        for (let i = 0; i < text.length; i += chunkSize) {
            await message.channel.send(text.substring(i, i + chunkSize));
        }
    }
};

module.exports = {
    sendLargeMessageService,
};
