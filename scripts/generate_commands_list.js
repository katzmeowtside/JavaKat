const fs = require('fs');
const path = require('path');

const commandsPath = path.join(__dirname, '..', 'commands');
const outputPath = path.join(__dirname, '..', 'slashcommands.txt');

let output = "KatBot Slash Commands:\n\n";

function readCommands(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
            readCommands(filePath);
        } else if (file.endsWith('.js')) {
            const command = require(filePath);
            if (command.data && command.data.name) {
                output += `/${command.data.name} - ${command.data.description}\n`;
                if (command.data.options && command.data.options.length > 0) {
                    command.data.options.forEach(opt => {
                        output += `  * ${opt.name} (${opt.description})\n`;
                    });
                }
                output += "\n";
            }
        }
    }
}

readCommands(commandsPath);

fs.writeFileSync(outputPath, output);
console.log(`Commands list written to ${outputPath}`);
