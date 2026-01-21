const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class InspireShuffleBag {
    constructor(items) {
        this.items = items;
        this.bag = [];
    }

    draw() {
        if (this.bag.length === 0) {
            this.bag = [...this.items];
            for (let i = this.bag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
            }
        }
        return this.bag.pop();
    }
}

class InspirePromptGen {
    constructor(statePath) {
        this.statePath = statePath;
        this.state = {
            used_hashes: new Set(),
            recent_prompts: [],
        };

        this.styles = [
            "Photorealistic", "hyperrealistic", "impressionistic", "expressionistic", "surrealist",
            "minimalist", "abstract", "art deco", "art nouveau", "baroque", "rococo", "classical",
            "renaissance", "romanticism", "ukiyo-e", "comic book", "manga", "anime", "cartoon",
            "pixel art", "vector art", "low poly", "cyberpunk", "steampunk", "biopunk", "fantasy",
            "sci-fi", "vintage", "retro", "polaroid", "35mm film", "long exposure", "black and white",
            "monochrome", "sepia", "matte painting", "digital painting", "oil painting", "watercolor",
            "charcoal sketch", "pencil drawing", "ink wash", "lithograph", "woodcut", "stained glass",
            "claymation", "CGI", "3D render", "vaporwave",
        ];
        this.styles_bag = new InspireShuffleBag(this.styles);

        this.subjects = [
            "a lone traveler", "an elderly woman", "a punk guitarist", "a masked courier",
            "a sleepy orange-and-white cat", "a cybernetic street vendor", "a forest witch",
            "a deep-sea diver", "a child holding a lantern", "a towering mech pilot",
            "a tired bartender", "a scientist in a cluttered lab", "a dragon-scarred knight",
            "a librarian guarding a forbidden archive", "a ballerina with ink-stained hands",
            "a detective with a broken umbrella", "a monk in quiet meditation",
            "a sentient vending machine", "a stray dog wearing a bandana",
        ];

        this.settings = [
            "on a rain-slick city street", "inside a candlelit apothecary",
            "in an abandoned train yard", "at the edge of a glowing forest",
            "in a cramped studio apartment", "beneath a massive stone cathedral",
            "on a desert highway at dusk", "in a misty mountain village",
            "in a neon arcade at midnight", "on a floating market over dark water",
            "in a quiet snow-covered alley", "inside a sunlit greenhouse full of vines",
            "in a vast underground library", "in a cluttered mechanic’s garage",
            "on a stormy coastline",
        ];

        this.visual_hooks = [
            "dust motes drifting through a sunbeam", "neon signs reflecting in puddles",
            "smoke curling from incense", "bioluminescent spores in the air",
            "a faint hologram flickering", "tangled cables and handwritten notes",
            "a soft glow from glass bottles", "wind tugging at loose fabric",
            "cracked tiles and peeling paint", "tiny sparks in the background",
            "a distant silhouette barely visible", "graffiti layered over old posters",
        ];

        this.actions = [
            "studying an open leather-bound tome", "adjusting a cracked pair of goggles",
            "holding a small object up to the light", "walking away without looking back",
            "leaning in close, listening carefully", "reaching toward something just out of frame",
            "standing completely still as the world blurs", "laughing quietly to themselves",
            "lighting a match with shaking fingers", "making eye contact with the viewer",
        ];

        this._loadState();
    }

    _ensureDir() {
        const dir = path.dirname(this.statePath);
        if (dir) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    _loadState() {
        this._ensureDir();
        if (!fs.existsSync(this.statePath)) {
            return;
        }
        try {
            const raw = JSON.parse(fs.readFileSync(this.statePath, 'utf-8'));
            this.state.used_hashes = new Set(raw.used_hashes || []);
            this.state.recent_prompts = Array.isArray(raw.recent_prompts) ? raw.recent_prompts : [];
        } catch (error) {
            this.state = { used_hashes: new Set(), recent_prompts: [] };
        }
    }

    _saveState() {
        this._ensureDir();
        const data = {
            used_hashes: Array.from(this.state.used_hashes),
            recent_prompts: this.state.recent_prompts.slice(-50),
            saved_at: Math.floor(Date.now() / 1000),
        };
        fs.writeFileSync(this.statePath, JSON.stringify(data, null, 2), 'utf-8');
    }
    
    _inspireSha1(text) {
        return crypto.createHash('sha1').update(text.trim()).digest('hex');
    }

    uniquePrompt() {
        while (true) {
            const style = this.styles_bag.draw();
            const prompt = `${this.subjects[Math.floor(Math.random() * this.subjects.length)]} ${this.settings[Math.floor(Math.random() * this.settings.length)]}, ${this.actions[Math.floor(Math.random() * this.actions.length)]}, ${this.visual_hooks[Math.floor(Math.random() * this.visual_hooks.length)]}. Style: ${style}.`;
            const h = this._inspireSha1(prompt);
            if (!this.state.used_hashes.has(h)) {
                this.state.used_hashes.add(h);
                this.state.recent_prompts.push(prompt);
                this._saveState();
                return prompt;
            }
        }
    }

    reset() {
        this.state = { used_hashes: new Set(), recent_prompts: [] };
        this._saveState();
    }
}

module.exports = { InspirePromptGen };