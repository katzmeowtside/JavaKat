const { JsonStore } = require('../../../services/storage/json_store');

const mockStore = {
    get: jest.fn()
};

jest.mock('../../../services/storage/json_store', () => {
    return {
        JsonStore: jest.fn(() => mockStore)
    };
});

jest.mock('../../../services/logging/file_logger', () => ({
    logError: jest.fn()
}));

const { handleReactionAdd, handleReactionRemove } = require('../../../services/reactrole/standard_handler');

describe('standard_handler', () => {
    let mockReaction;
    let mockUser;
    let mockMember;
    let mockRole;

    beforeEach(() => {
        jest.clearAllMocks();
        
        mockRole = { id: 'role1', name: 'Role 1' };
        
        mockMember = {
            roles: {
                cache: {
                    has: jest.fn()
                },
                add: jest.fn(),
                remove: jest.fn()
            }
        };

        mockReaction = {
            message: {
                id: 'msg1',
                guild: {
                    members: {
                        fetch: jest.fn().mockResolvedValue(mockMember)
                    },
                    roles: {
                        cache: {
                            get: jest.fn().mockReturnValue(mockRole)
                        }
                    }
                }
            },
            emoji: {
                name: '👍',
                id: null,
                toString: () => '👍'
            },
            partial: false
        };

        mockUser = {
            id: 'user1',
            bot: false
        };
    });

    describe('handleReactionAdd', () => {
        it('should add role if configured', async () => {
            mockStore.get.mockReturnValue({
                reactions: [{ emoji: '👍', role: 'role1' }]
            });
            mockMember.roles.cache.has.mockReturnValue(false);

            await handleReactionAdd(mockReaction, mockUser);

            expect(mockMember.roles.add).toHaveBeenCalledWith(mockRole, expect.any(String));
        });

        it('should ignore if user is bot', async () => {
            mockUser.bot = true;
            await handleReactionAdd(mockReaction, mockUser);
            expect(mockStore.get).not.toHaveBeenCalled();
        });
    });

    describe('handleReactionRemove', () => {
        it('should remove role if configured', async () => {
            mockStore.get.mockReturnValue({
                reactions: [{ emoji: '👍', role: 'role1' }]
            });
            mockMember.roles.cache.has.mockReturnValue(true);

            await handleReactionRemove(mockReaction, mockUser);

            expect(mockMember.roles.remove).toHaveBeenCalledWith(mockRole, expect.any(String));
        });
    });
});
