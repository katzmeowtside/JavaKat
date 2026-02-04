const sharp = require('sharp');

function generateRandomString(length = 6) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, 1, O, 0 to avoid confusion
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

async function generateCaptcha() {
    const text = generateRandomString();
    const width = 300;
    const height = 100;
    
    // Simple noise lines
    let lines = '';
    for(let i=0; i<5; i++) {
        const x1 = Math.random() * width;
        const y1 = Math.random() * height;
        const x2 = Math.random() * width;
        const y2 = Math.random() * height;
        lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="gray" stroke-width="2" />`;
    }

    // SVG Template
    const svg = `
    <svg width="${width}" height="${height}">
        <rect width="100%" height="100%" fill="#f0f0f0" />
        ${lines}
        <text x="50%" y="50%" font-family="Sans-serif" font-weight="bold" font-size="50" fill="#333" dominant-baseline="middle" text-anchor="middle" letter-spacing="5">${text}</text>
    </svg>
    `;

    const buffer = await sharp(Buffer.from(svg))
        .png()
        .toBuffer();

    return { text, buffer };
}

module.exports = { generateCaptcha };
