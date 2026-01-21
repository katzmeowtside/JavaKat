const { AttachmentBuilder } = require('discord.js');
const { Buffer } = require('node:buffer');

async function generateImageFileService(openaiClient, imageModel, prompt) {
    // Note: The original Python code had an asyncio.Lock.
    // In Node.js, for a single process bot, this kind of locking is often not necessary for I/O operations.
    // If you scale the bot to have multiple concurrent image generations that might interfere
    // with each other (e.g., resource limits), a simple mutex or semaphore pattern could be implemented here.

    const result = await openaiClient.images.generate({
        model: imageModel,
        prompt: prompt,
        size: "1024x1024",
        response_format: "b64_json" // Need to specify this to get base64
    });

    const image_base64 = result.data[0].b64_json;
    const image_bytes = Buffer.from(image_base64, 'base64');

    return new AttachmentBuilder(image_bytes, { name: 'katbot.png' });
}

module.exports = {
    generateImageFileService,
};
