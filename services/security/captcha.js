function generateCaptcha() {
    const phrases = [
        "Blue Ocean",
        "Silver Moon",
        "Golden Sun",
        "Green Forest",
        "Red Fire",
        "White Cloud",
        "Black Night",
        "Purple Rain",
        "Yellow Bird",
        "Brown Bear",
        "Swift Wind",
        "Quiet Lake",
        "Deep Sea",
        "High Mountain",
        "Bright Star"
    ];
    const text = phrases[Math.floor(Math.random() * phrases.length)];
    return { text };
}

module.exports = { generateCaptcha };
