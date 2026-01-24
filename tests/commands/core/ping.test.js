const pingCommand = require('../../../commands/core/ping');

describe('Command: ping', () => {
    it('should reply with Pong!', async () => {
        const mockInteraction = {
            reply: jest.fn()
        };
        
        await pingCommand.execute({}, mockInteraction);
        expect(mockInteraction.reply).toHaveBeenCalledWith('Pong!');
    });
});
