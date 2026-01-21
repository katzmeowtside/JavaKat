The translation of `reactrole/core.py` (now `rrbutton`) is complete.

Here’s a summary of what was translated:
-   A new slash command, `/rrbutton`, was implemented in `commands/mod/rrbutton.js` with `add` and `remove` subcommands.
-   A new service, `services/reactrole/interaction_handler.js`, handles the button clicks to assign or remove roles.
-   `bot.js` was updated to listen for button interactions and pass them to the handler.
-   The configuration is stored in `data/cogs_data/react_role.json`.

To test these changes:
1.  **Register the new slash commands**: Run `node deploy-commands.js`
2.  **Start your bot**: Run `node bot.js`

You can now use `/rrbutton add` to add role buttons to your bot's messages (create a message with `/post new` first if needed) and click them to toggle roles.

Please let me know which cog you would like me to translate next. The remaining untranslated cogs are:
-   `logging.py` (from `.logging`)
-   `welcome.py` (from `.welcome`)
-   `verification.py` (from `.verification`)
-   `owner/owner.py`
