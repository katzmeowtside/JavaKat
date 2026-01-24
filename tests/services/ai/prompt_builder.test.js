const { convoKey, stripBotMentions, buildUserContent } = require('../../../services/ai/prompt_builder');

describe('prompt_builder', () => {
    describe('convoKey', () => {
        it('should generate a key for a guild message', () => {
            const ctx = {
                author: { id: '123' },
                guild: { id: '456' }
            };
            expect(convoKey(ctx)).toBe('user:123:guild:456');
        });

        it('should generate a key for a DM', () => {
            const ctx = {
                user: { id: '123' }, // interaction objects use .user, message objects use .author
                guild: null
            };
            expect(convoKey(ctx)).toBe('user:123:guild:dm');
        });
    });

    describe('stripBotMentions', () => {
        it('should remove bot mentions', () => {
            const text = 'Hello <@999> there';
            const botId = '999';
            expect(stripBotMentions(text, botId)).toBe('Hello  there');
        });

        it('should remove bot nickname mentions', () => {
            const text = 'Hello <@!999> there';
            const botId = '999';
            expect(stripBotMentions(text, botId)).toBe('Hello  there');
        });

        it('should trim whitespace', () => {
            const text = '   Hello   ';
            const botId = '999';
            expect(stripBotMentions(text, botId)).toBe('Hello');
        });
    });

    describe('buildUserContent', () => {
        it('should return plain text if no images', () => {
            const text = 'Hello world';
            expect(buildUserContent(text, [])).toBe('Hello world');
        });

        it('should return content array if images are provided', () => {
            const text = 'Look at this';
            const images = ['http://example.com/image.png'];
            const result = buildUserContent(text, images);
            expect(result).toHaveLength(2);
            expect(result[0]).toEqual({ type: 'text', text: 'Look at this' });
            expect(result[1]).toEqual({ type: 'image_url', image_url: { url: 'http://example.com/image.png' } });
        });
    });
});
