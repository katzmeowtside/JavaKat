import os
import json
import time
import random
import hashlib
from dataclasses import dataclass, field
from typing import List, Set

# =========================================================
# INSPIRE PROMPT GENERATOR (persistent, non-repeating)
# =========================================================

def _inspire_sha1(text: str) -> str:
    return hashlib.sha1(text.strip().encode("utf-8")).hexdigest()


@dataclass
class _InspireShuffleBag:
    items: List[str]
    bag: List[str] = field(default_factory=list)

    def draw(self) -> str:
        if not self.bag:
            self.bag = self.items[:]
            random.shuffle(self.bag)
        return self.bag.pop()


@dataclass
class _InspireState:
    used_hashes: Set[str] = field(default_factory=set)
    recent_prompts: List[str] = field(default_factory=list)


class InspirePromptGen:
    def __init__(self, state_path: str):
        self.state_path = state_path
        self.state = _InspireState()

        self.styles = [
            "Photorealistic", "hyperrealistic", "impressionistic", "expressionistic", "surrealist",
            "minimalist", "abstract", "art deco", "art nouveau", "baroque", "rococo", "classical",
            "renaissance", "romanticism", "ukiyo-e", "comic book", "manga", "anime", "cartoon",
            "pixel art", "vector art", "low poly", "cyberpunk", "steampunk", "biopunk", "fantasy",
            "sci-fi", "vintage", "retro", "polaroid", "35mm film", "long exposure", "black and white",
            "monochrome", "sepia", "matte painting", "digital painting", "oil painting", "watercolor",
            "charcoal sketch", "pencil drawing", "ink wash", "lithograph", "woodcut", "stained glass",
            "claymation", "CGI", "3D render", "vaporwave",
        ]
        self.styles_bag = _InspireShuffleBag(self.styles)

        self.subjects = [
            "a lone traveler", "an elderly woman", "a punk guitarist", "a masked courier",
            "a sleepy orange-and-white cat", "a cybernetic street vendor", "a forest witch",
            "a deep-sea diver", "a child holding a lantern", "a towering mech pilot",
            "a tired bartender", "a scientist in a cluttered lab", "a dragon-scarred knight",
            "a librarian guarding a forbidden archive", "a ballerina with ink-stained hands",
            "a detective with a broken umbrella", "a monk in quiet meditation",
            "a sentient vending machine", "a stray dog wearing a bandana",
        ]

        self.settings = [
            "on a rain-slick city street", "inside a candlelit apothecary",
            "in an abandoned train yard", "at the edge of a glowing forest",
            "in a cramped studio apartment", "beneath a massive stone cathedral",
            "on a desert highway at dusk", "in a misty mountain village",
            "in a neon arcade at midnight", "on a floating market over dark water",
            "in a quiet snow-covered alley", "inside a sunlit greenhouse full of vines",
            "in a vast underground library", "in a cluttered mechanic’s garage",
            "on a stormy coastline",
        ]

        self.visual_hooks = [
            "dust motes drifting through a sunbeam", "neon signs reflecting in puddles",
            "smoke curling from incense", "bioluminescent spores in the air",
            "a faint hologram flickering", "tangled cables and handwritten notes",
            "a soft glow from glass bottles", "wind tugging at loose fabric",
            "cracked tiles and peeling paint", "tiny sparks in the background",
            "a distant silhouette barely visible", "graffiti layered over old posters",
        ]

        self.actions = [
            "studying an open leather-bound tome", "adjusting a cracked pair of goggles",
            "holding a small object up to the light", "walking away without looking back",
            "leaning in close, listening carefully", "reaching toward something just out of frame",
            "standing completely still as the world blurs", "laughing quietly to themselves",
            "lighting a match with shaking fingers", "making eye contact with the viewer",
        ]

        self._load_state()

    def _ensure_dir(self) -> None:
        d = os.path.dirname(self.state_path)
        if d:
            os.makedirs(d, exist_ok=True)

    def _load_state(self) -> None:
        self._ensure_dir()
        if not os.path.exists(self.state_path):
            return
        try:
            with open(self.state_path, "r", encoding="utf-8") as f:
                raw = json.load(f)
            self.state.used_hashes = set(raw.get("used_hashes", []))
            self.state.recent_prompts = list(raw.get("recent_prompts", []))
        except Exception:
            self.state = _InspireState()

    def _save_state(self) -> None:
        self._ensure_dir()
        with open(self.state_path, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "used_hashes": list(self.state.used_hashes),
                    "recent_prompts": self.state.recent_prompts[-50:],
                    "saved_at": int(time.time()),
                },
                f,
                indent=2,
                ensure_ascii=False,
            )

    def unique_prompt(self) -> str:
        while True:
            style = self.styles_bag.draw()
            prompt = (
                f"{random.choice(self.subjects)} {random.choice(self.settings)}, "
                f"{random.choice(self.actions)}, {random.choice(self.visual_hooks)}. "
                f"Style: {style}."
            )
            h = _inspire_sha1(prompt)
            if h not in self.state.used_hashes:
                self.state.used_hashes.add(h)
                self.state.recent_prompts.append(prompt)
                self._save_state()
                return prompt

    def reset(self) -> None:
        self.state = _InspireState()
        self._save_state()
