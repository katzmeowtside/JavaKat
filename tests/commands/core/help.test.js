const helpCommand = require('../../../commands/core/help');
const { EmbedBuilder, ActionRowBuilder } = require('discord.js');

// Mock client.commands collection
const mockCommands = new Map();
mockCommands.set('ping', { 
    data: { name: 'ping', description: 'Replies with Pong!', toJSON: () => ({ name: 'ping', description: 'Replies with Pong!' }) },
    category: 'core'
});
mockCommands.set('ban', {
    data: { name: 'ban', description: 'Bans a user.', toJSON: () => ({ name: 'ban', description: 'Bans a user.' }) },
    category: 'mod'
});

describe('Command: help', () => {
    let mockInteraction;
    let mockCollector;
    let mockResponse;

    beforeEach(() => {
        mockCollector = {
            on: jest.fn()
        };

        mockResponse = {
            resource: {
                message: {
                    createMessageComponentCollector: jest.fn().mockReturnValue(mockCollector)
                }
            }
        };

        mockInteraction = {
            user: { id: 'user1' },
            reply: jest.fn().mockResolvedValue(mockResponse),
            editReply: jest.fn()
        };
    });

    it('should display initial help menu', async () => {
        const client = { commands: mockCommands, user: { displayAvatarURL: () => 'https://example.com/avatar.png' } };
        mockInteraction.client = client;
        await helpCommand.execute(mockInteraction);
        
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({
            embeds: expect.any(Array),
            components: expect.any(Array)
        }));
    });

    // Testing collector interaction is complex without a full event emitter mock, 
    // but we can verify the collector was created.
    it('should create a collector', async () => {
        const client = { commands: mockCommands, user: { displayAvatarURL: () => 'https://example.com/avatar.png' } };
        mockInteraction.client = client;
        await helpCommand.execute(mockInteraction);
        
        expect(mockResponse.resource.message.createMessageComponentCollector).toHaveBeenCalled();
    });
});
