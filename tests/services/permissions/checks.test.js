const { isServerModOrAdmin, isOwner } = require('../../../services/permissions/checks');
const { PermissionsBitField } = require('discord.js');

describe('checks', () => {
    let mockClient;
    let mockInteraction;

    beforeEach(() => {
        mockClient = {
            application: {
                fetch: jest.fn().mockResolvedValue({
                    owner: { id: 'owner-id', tag: 'Owner#1234' }
                })
            }
        };

        mockInteraction = {
            user: { id: 'user-id' },
            member: {
                permissions: {
                    has: jest.fn()
                },
                roles: {
                    cache: {
                        filter: jest.fn().mockReturnValue({ size: 0 })
                    }
                }
            },
            guild: {
                ownerId: 'guild-owner-id'
            }
        };
    });

    describe('isOwner', () => {
        it('should return true for bot owner', async () => {
            mockInteraction.user.id = 'owner-id';
            expect(await isOwner(mockClient, mockInteraction)).toBe(true);
        });

        it('should return false for other users', async () => {
            mockInteraction.user.id = 'user-id';
            expect(await isOwner(mockClient, mockInteraction)).toBe(false);
        });

        it('should return true for team member owner', async () => {
            mockClient.application.fetch.mockResolvedValue({
                owner: { 
                    members: new Map([['team-member-id', {}]]) 
                }
            });
            mockInteraction.user.id = 'team-member-id';
            expect(await isOwner(mockClient, mockInteraction)).toBe(true);
        });
    });

    describe('isServerModOrAdmin', () => {
        it('should return true for bot owner', async () => {
            mockInteraction.user.id = 'owner-id';
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(true);
        });

        it('should return false if not in guild', async () => {
            mockInteraction.guild = null;
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(false);
        });

        it('should return true for guild owner', async () => {
            mockInteraction.user.id = 'guild-owner-id';
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(true);
        });

        it('should return true for admin permission', async () => {
            mockInteraction.member.permissions.has.mockReturnValue(true);
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(true);
            expect(mockInteraction.member.permissions.has).toHaveBeenCalledWith(PermissionsBitField.Flags.Administrator);
        });

        it('should return true for mod role', async () => {
            mockInteraction.member.permissions.has.mockReturnValue(false);
            mockInteraction.member.roles.cache.filter.mockReturnValue({ size: 1 });
            
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(true);
        });

        it('should return false for regular user', async () => {
            mockInteraction.member.permissions.has.mockReturnValue(false);
            mockInteraction.member.roles.cache.filter.mockReturnValue({ size: 0 });
            
            expect(await isServerModOrAdmin(mockClient, mockInteraction)).toBe(false);
        });
    });
});
