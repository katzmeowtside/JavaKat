// IMPORTANT: Authentication
// This command requires Google Cloud credentials to be set up in your environment.
// 1. Create a service account in your Google Cloud project with the "Billing Account Viewer" role.
// 2. Download the JSON key for this service account.
// 3. Set the GOOGLE_APPLICATION_CREDENTIALS environment variable to the absolute path of this JSON file.
//    e.g., export GOOGLE_APPLICATION_CREDENTIALS="/path/to/your/service-account-file.json"

const { CloudBillingClient } = require('@google-cloud/billing');
const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { isOwner } = require('../../services/permissions/checks');
const { logError } = require('../../services/logging/file_logger');

// Initialize the client.
// The client will automatically find and use the credentials from the environment variable.
const billingClient = new CloudBillingClient();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('usage')
        .setDescription('Checks Google Cloud API usage for the "discord" project. (DEV only)'),
    async execute(interaction) {
        if (!await isOwner(interaction.client, interaction)) {
            return interaction.reply({ content: "You do not have permission to use this command.", flags: [MessageFlags.Ephemeral] });
        }
        
        // This is a placeholder for your Google Cloud Project ID.
        // The project ID for 'discord' needs to be specified here.
        const projectId = 'projects/discord'; // Replace 'discord' with your actual project ID if different.

        console.log('Executing /usage command for project:', projectId);

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        try {
            const [billingInfo] = await billingClient.getProjectBillingInfo({ name: projectId });
            console.log('Billing info retrieved:', billingInfo);
            
            let response;
            if (billingInfo.billingEnabled) {
                response = `✅ Billing is **enabled** for project 
${projectId}
.
- **Billing Account:** 
${billingInfo.billingAccountName}`;
            } else {
                response = `❌ Billing is **disabled** for project 
${projectId}
.`;
            }
            
            // To get detailed cost, you would typically need to query the billing account's usage data,
            // which is a more complex operation involving datasets in BigQuery.
            // This basic check confirms if billing is active.
            
            await interaction.editReply(response);

        } catch (error) {
            logError(error, 'gcloud_usage command failed');
            console.error(error);
            let errorMessage = `An error occurred while fetching billing info.
- **Error:** 
${error.message}
- **Details:** Check the console for more details.

**Troubleshooting:**
1.  Ensure the 
@google-cloud/billing
 package is installed (
npm install @google-cloud/billing
).
2.  Make sure the 
GOOGLE_APPLICATION_CREDENTIALS
 environment variable is set correctly.
3.  The service account must have the 'Billing Account Viewer' role on the project.`;
            
            await interaction.editReply(errorMessage);
        }
    },
};
