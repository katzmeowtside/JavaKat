const { sendLargeMessageService } = require('../../services/discord_utils');

describe('discord_utils', () => {
    describe('sendLargeMessageService', () => {
        it('should send short message as reply', async () => {
            const message = {
                reply: jest.fn().mockResolvedValue({})
            };
            const text = 'Short message';
            
            await sendLargeMessageService(message, text);
            expect(message.reply).toHaveBeenCalledWith(expect.objectContaining({ content: text }));
        });

        it('should split long message into chunks', async () => {
            const message = {
                reply: jest.fn(),
                channel: {
                    send: jest.fn().mockResolvedValue({})
                }
            };
            
            // Generate 2005 chars
            const text = 'a'.repeat(2005);
            
            await sendLargeMessageService(message, text);
            
            expect(message.reply).not.toHaveBeenCalled();
            expect(message.channel.send).toHaveBeenCalledTimes(2);
            // 1900 chunk size
            expect(message.channel.send).toHaveBeenNthCalledWith(1, 'a'.repeat(1900));
            expect(message.channel.send).toHaveBeenNthCalledWith(2, 'a'.repeat(105));
        });
    });
});
