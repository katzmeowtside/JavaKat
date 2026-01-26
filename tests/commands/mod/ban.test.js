// Mock permissions checks
jest.mock('../../../services/permissions/checks', () => ({
    isServerModOrAdmin: jest.fn(),
    isOwner: jest.fn()
}));

jest.mock('../../../services/logging/logger', () => ({
    sendLog: jest.fn(),
    sendErrorLog: jest.fn()
}));

const banCommand = require('../../../commands/mod/ban');
const { isServerModOrAdmin, isOwner } = require('../../../services/permissions/checks');
const { sendLog } = require('../../../services/logging/logger');

describe('Command: ban', () => {
    let mockInteraction;
    let mockMember;
    let mockUser;

    beforeEach(() => {
        jest.clearAllMocks();
        
        mockUser = { id: 'target-id', tag: 'Target#0000' };
        
        mockMember = {
            bannable: true,
            user: mockUser
        };

        mockInteraction = {
            client: {},
            user: { id: 'executor-id', tag: 'Executor#0000', toString: () => '<@executor-id>' },
            guild: {
                id: 'guild1',
                members: {
                    fetch: jest.fn().mockResolvedValue(mockMember),
                    ban: jest.fn().mockResolvedValue()
                }
            },
            options: {
                getUser: jest.fn().mockReturnValue(mockUser),
                getString: jest.fn().mockReturnValue('Spam'),
                getBoolean: jest.fn().mockReturnValue(false)
            },
            reply: jest.fn()
        };
    });

    it('should prevent unauthorized usage', async () => {
        isOwner.mockResolvedValue(false);
        isServerModOrAdmin.mockResolvedValue(false);
        
        await banCommand.execute(mockInteraction);
        
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('permission') }));
        expect(mockInteraction.guild.members.ban).not.toHaveBeenCalled();
    });

    it('should prevent banning unbannable members', async () => {
        isServerModOrAdmin.mockResolvedValue(true);
        mockMember.bannable = false;
        
        await banCommand.execute(mockInteraction);
        
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('cannot ban') }));
        expect(mockInteraction.guild.members.ban).not.toHaveBeenCalled();
    });

    it('should ban a user and log it', async () => {
        isServerModOrAdmin.mockResolvedValue(true);
        
        await banCommand.execute(mockInteraction);
        
        expect(mockInteraction.guild.members.ban).toHaveBeenCalledWith(mockUser, expect.objectContaining({ reason: 'Spam' }));
        expect(mockInteraction.reply).toHaveBeenCalledWith(expect.objectContaining({ content: expect.stringContaining('Banned') }));
        expect(sendLog).toHaveBeenCalled();
    });
});
