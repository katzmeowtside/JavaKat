const { JsonStore } = require('../../../services/storage/json_store');

// Mock dependencies
const mockJsonStoreInstance = {
    get: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
};

jest.mock('../../../services/storage/json_store', () => {
    return {
        JsonStore: jest.fn(() => mockJsonStoreInstance)
    };
});

jest.mock('../../../services/logging/file_logger', () => ({
    logError: jest.fn()
}));

const { setSticky, removeSticky, hasSticky, handleStickyMessage } = require('../../../services/mod/sticky_service');

describe('sticky_service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('CRUD', () => {
        it('should set sticky', () => {
            setSticky('channel1', 'content');
            expect(mockJsonStoreInstance.set).toHaveBeenCalledWith('channel1', {
                content: 'content',
                lastMessageId: null
            });
        });

        it('should remove sticky', () => {
            removeSticky('channel1');
            expect(mockJsonStoreInstance.delete).toHaveBeenCalledWith('channel1');
        });

        it('should check hasSticky', () => {
            mockJsonStoreInstance.get.mockReturnValue({ content: 'foo' });
            expect(hasSticky('channel1')).toBe(true);
            
            mockJsonStoreInstance.get.mockReturnValue(null);
            expect(hasSticky('channel2')).toBe(false);
        });
    });

    describe('handleStickyMessage', () => {
        let mockMessage;

        beforeEach(() => {
            mockMessage = {
                guild: { id: 'g1' },
                channel: { 
                    id: 'c1',
                    send: jest.fn().mockResolvedValue({ id: 'new-msg-id' }),
                    messages: {
                        fetch: jest.fn()
                    }
                },
                id: 'msg-id',
                delete: jest.fn()
            };
        });

        it('should ignore if no sticky set', async () => {
            mockJsonStoreInstance.get.mockReturnValue(null);
            await handleStickyMessage(mockMessage);
            expect(mockMessage.channel.send).not.toHaveBeenCalled();
        });

        it('should ignore if message IS the sticky message', async () => {
            mockJsonStoreInstance.get.mockReturnValue({ lastMessageId: 'msg-id' });
            await handleStickyMessage(mockMessage);
            expect(mockMessage.channel.send).not.toHaveBeenCalled();
        });

        it('should resend sticky message', async () => {
            mockJsonStoreInstance.get.mockReturnValue({ 
                content: 'Sticky Content',
                lastMessageId: 'old-msg-id'
            });

            // Mock finding old message to delete
            const mockOldMsg = { delete: jest.fn().mockResolvedValue() };
            mockMessage.channel.messages.fetch.mockResolvedValue(mockOldMsg);

            await handleStickyMessage(mockMessage);

            // Should fetch and delete old message
            expect(mockMessage.channel.messages.fetch).toHaveBeenCalledWith('old-msg-id');
            expect(mockOldMsg.delete).toHaveBeenCalled();

            // Should send new message
            expect(mockMessage.channel.send).toHaveBeenCalledWith(expect.objectContaining({
                content: expect.stringContaining('Sticky Content')
            }));

            // Should update store
            expect(mockJsonStoreInstance.set).toHaveBeenCalledWith('c1', {
                content: 'Sticky Content',
                lastMessageId: 'new-msg-id'
            });
        });
    });
});
