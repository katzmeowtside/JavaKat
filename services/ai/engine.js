const get_text_model = () => {
    return process.env.KATBOT_TEXT_MODEL || "gpt-5-mini";
};

const get_image_model = () => {
    return process.env.KATBOT_IMAGE_MODEL || "gpt-image-1-mini";
};

const get_creator_id = () => {
    return "1429887737053581474"; // Discord IDs are strings in JS
};

const get_temperature = () => {
    return 1.0;
};

const get_max_completion_tokens = () => {
    return 1500;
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
