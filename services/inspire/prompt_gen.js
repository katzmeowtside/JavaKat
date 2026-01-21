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

        this.subjects = [
            "a fluffy white cat", "a futuristic cityscape", "a weathered pirate", "a blooming cherry blossom tree",
            "a lone traveler", "an elderly woman", "a punk guitarist", "a masked courier",
            "a cybernetic street vendor", "a forest witch", "a deep-sea diver", "a child holding a lantern",
            "a towering mech pilot", "a tired bartender", "a scientist in a cluttered lab",
            "a dragon-scarred knight", "a librarian guarding a forbidden archive", "a ballerina",
            "a detective", "a monk", "a sentient vending machine", "a stray dog"
        ];

        this.contexts = [
            "sitting on a windowsill", "amidst towering skyscrapers", "on a stormy ship deck", "in a peaceful garden",
            "on a rain-slick city street", "inside a candlelit apothecary", "in an abandoned train yard",
            "at the edge of a glowing forest", "in a cramped studio apartment", "beneath a massive stone cathedral",
            "on a desert highway at dusk", "in a misty mountain village", "in a neon arcade at midnight",
            "on a floating market over dark water", "in a quiet snow-covered alley", "inside a sunlit greenhouse",
            "in a vast underground library", "in a cluttered mechanic’s garage", "on a stormy coastline"
        ];

        this.details = [
            "with piercing blue eyes", "with golden wavy hair", "chasing a mechanical mouse",
            "wearing a tattered coat", "petals falling gently around them", "holding a glowing artifact",
            "surrounded by floating geometric shapes", "covered in bioluminescent tattoos",
            "reading an ancient scroll", "adjusting complex machinery", "playing a holographic instrument",
            "sipping from a cracked mug", "wrapped in heavy furs", "surrounded by fireflies"
        ];

        this.moods = [
            "serene", "chaotic", "cozy", "mystical", "melancholic", "energetic",
            "eerie", "whimsical", "tense", "nostalgic", "hopeful", "ominous",
            "dreamy", "gritty", "ethereal", "solitary"
        ];

        this.lightings = [
            "sunlight streaming through clouds", "dramatic shadows", "cinematic lighting",
            "bioluminescent glow", "soft candlelight", "neon rim lighting",
            "harsh fluorescent overheads", "golden hour warmth", "moonlight reflecting on water",
            "strobe lights", "volumetric fog", "god rays"
        ];

        this.compositions = [
            "centered composition", "wide shot", "foreground focus", "low angle", "birds-eye view",
            "close-up portrait", "dutch angle", "rule of thirds", "symmetrical framing",
            "panoramic view", "macro shot", "dynamic perspective"
        ];

        this.styles = [
            "Photorealistic", "hyperrealistic", "impressionistic", "expressionistic", "surrealist",
            "minimalist", "abstract", "art deco", "art nouveau", "baroque", "rococo", "classical",
            "renaissance", "romanticism", "ukiyo-e", "comic book", "manga", "anime", "cartoon",
            "pixel art", "vector art", "low poly", "cyberpunk", "steampunk", "biopunk", "fantasy",
            "sci-fi", "vintage", "retro", "polaroid", "35mm film", "long exposure", "black and white",
            "monochrome", "sepia", "matte painting", "digital painting", "oil painting", "watercolor",
            "charcoal sketch", "pencil drawing", "ink wash", "lithograph", "woodcut", "stained glass",
            "claymation", "CGI", "3D render", "vaporwave"
        ];
        this.styles_bag = new InspireShuffleBag(this.styles);

        this.technical = [
            "8K UHD", "DSLR 50mm lens", "HDR", "volumetric lighting", "ray tracing",
            "Unreal Engine 5", "Octane Render", "sharp focus", "highly detailed",
            "ISO 100", "f/1.8 aperture", "4k resolution"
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

    _pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    uniquePrompt(level = 1) {
        while (true) {
            const style = this.styles_bag.draw();
            const subject = this._pick(this.subjects);
            const context = this._pick(this.contexts);
            const detail = this._pick(this.details);
            const mood = this._pick(this.moods);
            const lighting = this._pick(this.lightings);
            const composition = this._pick(this.compositions);
            const tech = this._pick(this.technical);

            let prompt = "";
            
            // Level 1: Low (3-4 elements)
            // Subject + Context + Style
            if (level === 1) {
                prompt = `${subject}, ${context}. ${style} style.`;
            }
            // Level 2: Medium (~6 elements)
            // Subject + Context + Detail + Mood + Style + Lighting
            else if (level === 2) {
                prompt = `${subject}, ${context}, ${detail}. Mood: ${mood}. Lighting: ${lighting}. Style: ${style}.`;
            }
            // Level 3: High (All elements)
            else {
                prompt = `${subject}, ${context}, ${detail}. ${mood} atmosphere, ${lighting}. ${composition}. ${style} style. Technical specs: ${tech}.`;
            }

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
