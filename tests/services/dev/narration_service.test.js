const NarrationService = require('../../../services/dev/narration_service');
const { EventEmitter } = require('events');
const { Readable } = require('stream');

// Mock Client
class MockClient extends EventEmitter {
    constructor() {
        super();
        this.channels = {
            fetch: async (id) => {
                return {
                    send: async (payload) => {
                        return { id: 'mock-message-id' };
                    }
                };
            }
        };
    }
    isReady() { return true; }
}

async function test() {
    process.env.DEVLOG_CHANNEL_ID = '123456789';
    
    const mockClient = new MockClient();
    const service = new NarrationService(mockClient);

    const mockStdin = new Readable({
        read() {}
    });
    
    const originalStdin = process.stdin;
    Object.defineProperty(process, 'stdin', {
        value: mockStdin,
        configurable: true
    });

    service.start();

    mockStdin.push(JSON.stringify({
        category: 'feat',
        area: 'Test',
        motivation: 'Unit testing',
        outcome: 'Verified'
    }) + '\n');

    mockStdin.push(null); // End of stream

    // Wait for the close event
    await new Promise(resolve => setTimeout(resolve, 500));
    
    Object.defineProperty(process, 'stdin', {
        value: originalStdin
    });

    console.log('NarrationService test completed successfully.');
}

if (require.main === module) {
    test().catch(err => {
        console.error(err);
        process.exit(1);
    });
}
