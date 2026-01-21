const convoKey = (ctx) => {
    const user = ctx.author || ctx.user;
    const guildId = ctx.guild ? ctx.guild.id : "dm";
    return `user:${user.id}:guild:${guildId}`;
};

const stripBotMentions = (text, botId) => {
    return text.replace(new RegExp(`<@${botId}>`, 'g'), "").replace(new RegExp(`<@!${botId}>`, 'g'), "").trim();
};

const pickMeow = () => {
    const meows = ["meow", "mrow", "mrrp", "rraaaow", "prrr", "hisss"];
    return meows[Math.floor(Math.random() * meows.length)];
};

const buildUserContent = (userText, imageUrls) => {
    if (!imageUrls || imageUrls.length === 0) {
        return userText;
    }
    const content = [{ type: "text", text: userText || "" }];
    for (const url of imageUrls) {
        content.push({ type: "image_url", image_url: { url: url } });
    }
    return content;
};

module.exports = {
    convoKey,
    stripBotMentions,
    pickMeow,
    buildUserContent,
};
