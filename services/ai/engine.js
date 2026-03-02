const get_text_model = () => {
    return process.env.KATBOT_TEXT_MODEL || "gemini-2.5-flash";
};

const get_image_model = () => {
    return process.env.KATBOT_IMAGE_MODEL || "imagen-4.0-generate-001";
};

const get_creator_id = () => {
    return process.env.CREATOR_ID || "1429887737053581474"; // Fallback to original creator
};

const get_temperature = () => {
    return 1.0;
};

const get_max_completion_tokens = () => {
    return 1024;
};

const get_max_turns = () => {
    return 15;
};

module.exports = {
    get_text_model,
    get_image_model,
    get_creator_id,
    get_temperature,
    get_max_completion_tokens,
    get_max_turns,
};
