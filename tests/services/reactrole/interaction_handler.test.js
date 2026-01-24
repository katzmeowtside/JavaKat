const { JsonStore } = require('../../../services/storage/json_store');

const mockStore = {
    get: jest.fn(),
    set: jest.fn()
};

jest.mock('../../../services/storage/json_store', () => {
    return {
        JsonStore: jest.fn(() => mockStore)
    };
});

jest.mock('../../../services/logging/file_logger', () => ({
    logError: jest.fn()
}));

const { handleReactRoleInteraction } = require('../../../services/reactrole/interaction_handler');

describe('interaction_handler', () => {
    let mockInteraction;

    beforeEach(() => {
        jest.clearAllMocks();
        mockInteraction = {
            isButton: jest.fn().mockReturnValue(true),
            message: { id: 'msg1' },
            customId: 'btn1',
            guild: {
                roles: {
                    cache: {
                        get: jest.fn()
                    }
                }
            },
            member: {
                roles: {
                    cache: {
                        has: jest.fn()
                    },
                    add: jest.fn(),
                    remove: jest.fn()
                }
            },
            reply: jest.fn()
        };
    });

    it('should ignore non-button interactions', async () => {
        mockInteraction.isButton.mockReturnValue(false);
        await handleReactRoleInteraction(mockInteraction);
        expect(mockStore.get).not.toHaveBeenCalled();
    });

    it('should ignore if no config for message', async () => {
        mockStore.get.mockReturnValue(null);
        await handleReactRoleInteraction(mockInteraction);
        expect(mockInteraction.reply).not.toHaveBeenCalled();
    });

    it('should ignore if button customId not found', async () => {
        mockStore.get.mockReturnValue({
            buttons: [{ custom_id: 'other-btn' }]
        });
        await handleReactRoleInteraction(mockInteraction);
        expect(mockInteraction.reply).not.toHaveBeenCalled();
    });

    it('should remove role if user has it', async () => {
        mockStore.get.mockReturnValue({
            buttons: [{ custom_id: 'btn1', role: 'role1' }]
        });
        
        const mockRole = { name: 'Role 1', id: 'role1' };
        mockInteraction.guild.roles.cache.get.mockReturnValue(mockRole);
        mockInteraction.member.roles.cache.has.mockReturnValue(true);

        await handleReactRoleInteraction(mockInteraction);

        expect(mockInteraction.member.roles.remove).toHaveBeenCalledWith(mockRole, expect.any(String));
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('removed') }));
    });

    it('should add role if user does not have it', async () => {
        mockStore.get.mockReturnValue({
            buttons: [{ custom_id: 'btn1', role: 'role1' }]
        });
        
        const mockRole = { name: 'Role 1', id: 'role1' };
        mockInteraction.guild.roles.cache.get.mockReturnValue(mockRole);
        mockInteraction.member.roles.cache.has.mockReturnValue(false);

        await handleReactRoleInteraction(mockInteraction);

        expect(mockInteraction.member.roles.add).toHaveBeenCalledWith(mockRole, expect.any(String));
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('added') }));
    });
});
