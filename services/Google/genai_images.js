const { AttachmentBuilder } = require('discord.js');
const { Buffer } = require('node:buffer');
const { get_text_model } = require('../ai/engine');
const { logError, logInfo } = require('../logging/file_logger');
const fs = require('fs');
const path = require('path');

// Helper to handle image data from potential Google GenAI responses
function processGenAIImageResponse(result) {
    if (result.generatedImages && result.generatedImages.length > 0) {
        const genImg = result.generatedImages[0];
        if (genImg.image && genImg.image.imageBytes) {
            const image_bytes = Buffer.from(genImg.image.imageBytes, 'base64');
            return new AttachmentBuilder(image_bytes, { name: 'generated_art.png' });
        }
    }
    
    // Check for snake_case (potential SDK variance)
    if (result.generated_images && result.generated_images.length > 0) {
        const genImg = result.generated_images[0];
        // Check both structure depths
        if (genImg.image && genImg.image.image_bytes) {
             const image_bytes = Buffer.from(genImg.image.image_bytes, 'base64');
             return new AttachmentBuilder(image_bytes, { name: 'generated_art.png' });
        }
        if (genImg.image_bytes) {
             const image_bytes = Buffer.from(genImg.image_bytes, 'base64');
             return new AttachmentBuilder(image_bytes, { name: 'generated_art.png' });
        }
    }
    
    // Fallback for different response formats
    if (result.images && result.images.length > 0) {
         const img = result.images[0];
         if (img.base64) {
             const image_bytes = Buffer.from(img.base64, 'base64');
             return new AttachmentBuilder(image_bytes, { name: 'generated_art.png' });
         }
    }

    return null;
}

async function generateImageFileService(genAIClient, imageModel, prompt, inputImageBuffer = null) {
    logInfo(`Attempting image generation with model: ${imageModel}`, 'ImageGen');
    
    // For @google/genai, generateImages takes a prompt string or config
    const params = {
        model: imageModel,
        prompt: prompt,
        config: {
            // Optional configs like number of images, aspect ratio etc.
            number_of_images: 1,
            include_rai_reason: true
        }
    };

    if (inputImageBuffer) {
        logInfo("Using Pseudo-Edit (Description + Generation) for image input...", 'ImageGen');
        try {
            const textModel = get_text_model(); // e.g. gemini-2.5-flash
            
            // 1. Describe the input image
            const descriptionResult = await genAIClient.models.generateContent({
                model: textModel,
                contents: [
                    { 
                        role: 'user', 
                        parts: [
                            { text: "Describe this image in extreme visual detail, focusing on style, composition, colors, and subject." },
                            { inlineData: { data: inputImageBuffer.toString('base64'), mimeType: 'image/png' } }
                        ]
                    }
                ]
            });
            
            const description = descriptionResult.text;
            if (!description) throw new Error("Failed to describe image for fallback.");
            
            // 2. Combine description with user prompt
            const newPrompt = `Original Image Description: ${description}\n\nUser Edit Request: ${prompt}\n\nCreate a new image based on the User Edit Request while maintaining the essence of the Original Image.`;
            logInfo(`Pseudo-Edit Prompt: ${newPrompt.substring(0, 100)}...`, 'ImageGen');
            
            params.prompt = newPrompt;
            // Proceed to standard generation below...
        } catch (fallbackError) {
            logError(fallbackError, "Pseudo-Edit image generation failed");
            throw fallbackError;
        }
    }

    try {
        const result = await genAIClient.models.generateImages(params);
        
        const attachment = processGenAIImageResponse(result);
        if (attachment) return attachment;
        
        // Log failure details to a file
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const logDir = path.join(__dirname, '..', '..', 'logs');
        if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
        
        const logFile = path.join(logDir, `genai_error_${timestamp}.json`);
        fs.writeFileSync(logFile, JSON.stringify(result, null, 2));
        
        logError(`No image data found in response. Full response dumped to: ${logFile}`, 'ImageGen');
        throw new Error(`No image data in response. Check log file: ${logFile}`);

    } catch (error) {
        logError(error, `Primary model (${imageModel}) image generation failed`);
        throw error;
    }
}

module.exports = {
    generateImageFileService,
};
