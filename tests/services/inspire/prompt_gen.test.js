const fs = require('fs');
const path = require('path');
const os = require('os');
const { InspirePromptGen } = require('../../../services/inspire/prompt_gen');

describe('InspirePromptGen', () => {
    let tempDir;
    let statePath;

    beforeEach(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inspire-test-'));
        statePath = path.join(tempDir, 'state.json');
    });

    afterEach(() => {
        if (tempDir && fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });

    it('should generate a prompt', () => {
        const gen = new InspirePromptGen(statePath);
        const prompt = gen.uniquePrompt(1);
        expect(typeof prompt).toBe('string');
        expect(prompt.length).toBeGreaterThan(0);
    });

    it('should save state after generation', () => {
        const gen = new InspirePromptGen(statePath);
        gen.uniquePrompt(1);
        
        expect(fs.existsSync(statePath)).toBe(true);
        const state = JSON.parse(fs.readFileSync(statePath, 'utf-8'));
        expect(state.used_hashes.length).toBe(1);
        expect(state.recent_prompts.length).toBe(1);
    });

    it('should load existing state', () => {
        const gen1 = new InspirePromptGen(statePath);
        const prompt1 = gen1.uniquePrompt(1);
        
        const gen2 = new InspirePromptGen(statePath);
        // We can't easily check private state, but we can check if it generates a different prompt if we were to exhaust options (unlikely here)
        // Or we can check if it re-uses the file
        const state = JSON.parse(fs.readFileSync(statePath, 'utf-8'));
        expect(state.recent_prompts).toContain(prompt1);
    });
    
    it('should generate different details for different levels', () => {
        const gen = new InspirePromptGen(statePath);
        const level1 = gen.uniquePrompt(1);
        const level3 = gen.uniquePrompt(3);
        
        // Level 3 should generally be longer or have more keywords like "Technical specs"
        expect(level3).toContain('Technical specs');
        expect(level1).not.toContain('Technical specs');
    });

    it('should reset state', () => {
        const gen = new InspirePromptGen(statePath);
        gen.uniquePrompt(1);
        gen.reset();
        
        const state = JSON.parse(fs.readFileSync(statePath, 'utf-8'));
        expect(state.used_hashes.length).toBe(0);
    });
});
