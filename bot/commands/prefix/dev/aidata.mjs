import { emoji, image, color } from "../../../helpers/theme.mjs";
import ResponseBuilder from "../../../core/builders/ResponseBuilder.mjs";
import {
  TextDisplayBuilder,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
} from "discord.js";

export default {
  name: "aidata",
  description: "View AI system data and statistics",
  usage: "aidata",
  aliases: ["aistats", "aibrain", "aiinfo"],
  category: "dev",
  devOnly: true,
  
  async execute(message, args, client) {
    const devIds = Array.isArray(client.config?.bot?.devIds) ? client.config.bot.devIds : [];
    if (devIds.length === 0 || !devIds.includes(message.author.id)) {
      return message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [ResponseBuilder.createError(
          `# ${emoji.title} __Developer Only Command__\n\n` +
          `${emoji.no} This command is restricted to the bot developer.\n` +
          `${emoji.arrow} Developer${devIds.length > 1 ? 's' : ''}: ${devIds.length > 0 ? devIds.map(id => `<@${id}>`).join(' • ') : '\`Not set in config\`'}`
        )],
        allowedMentions: { repliedUser: false },
      });
    }

    const aiManager = client.aiManager;
    
    if (!aiManager) {
      return message.reply({
        flags: MessageFlags.IsComponentsV2,
        components: [ResponseBuilder.createError(
          `# ${emoji.title} __AI Manager alert__\n\n` +
          `${emoji.arrow} The AI system may not be properly initialized.`
        )],
        allowedMentions: { repliedUser: false },
      });
    }
    
    return await showAIStats(message, client);
  }
};

async function showAIStats(message, client) {
  const aiManager = client.aiManager;
  const aiCore = aiManager.aiCore;
  const commService = aiManager.comm;
  
  const totalGuilds = client.guilds.cache.size;
  const totalMembers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
  
  const aiStats = await aiManager.getAIStats();
  const syncStats = aiManager.syncService?.getSyncHealth() || {};
  const healthStats = aiManager.healthService?.getHealthMetrics() || {};
  const keywords = await aiCore.getAllKeywords();
  
  const container = new ContainerBuilder()
    .setAccentColor(color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${emoji.title} __Tohka AI System Data__`)
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{
      media: { url: image.main },
      title: "Tohka AI System",
      subtitle: `${totalGuilds} guilds • ${totalMembers.toLocaleString()} members`
    }]))
    .addSeparatorComponents(new SeparatorBuilder())
    .addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${emoji.clouds} **__AI System Overview__**\n` +
            `> ${emoji.arrow} **Total Users:** \`${aiStats?.totalUsers || 0}\`\n` +
            `> ${emoji.arrow} **Total Interactions:** \`${aiStats?.totalInteractions || 0}\`\n` +
            `> ${emoji.arrow} **Knowledge Base:** \`${aiStats?.totalKnowledge || 0}\` entries\n` +
            `> ${emoji.arrow} **Learning Data:** \`${aiStats?.learningDataSize || 0}\` entries\n` +
            `> ${emoji.arrow} **Conversation History:** \`${aiStats?.conversationHistorySize || 0}\` entries\n` +
            `> ${emoji.arrow} **Language:** \`English Only\``
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(image.thumbnail)
            .setDescription("AI System Overview")
        )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__AI Performance Metrics__**\n` +
        `> ${emoji.arrow} **Response Time:** \`${healthStats.avgResponseTime || 0}ms\`\n` +
        `> ${emoji.arrow} **Success Rate:** \`${healthStats.successRate || 0}%\`\n` +
        `> ${emoji.arrow} **Memory Usage:** \`${healthStats.memoryUsage || 0}MB\`\n` +
        `> ${emoji.arrow} **Active Sessions:** \`${healthStats.activeSessions || 0}\`\n` +
        `> ${emoji.arrow} **Error Rate:** \`${healthStats.errorRate || 0}%\`\n` +
        `> ${emoji.arrow} **Uptime:** \`${healthStats.uptime || 'Unknown'}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Sync Service Statistics__**\n` +
        `> ${emoji.arrow} **Queue Size:** \`${syncStats.queueSize || 0}\`\n` +
        `> ${emoji.arrow} **Success Rate:** \`${syncStats.successRate || 0}%\`\n` +
        `> ${emoji.arrow} **Total Operations:** \`${syncStats.totalOperations || 0}\`\n` +
        `> ${emoji.arrow} **Successful Operations:** \`${syncStats.successfulOperations || 0}\`\n` +
        `> ${emoji.arrow} **Failed Operations:** \`${syncStats.failedOperations || 0}\`\n` +
        `> ${emoji.arrow} **Health Status:** \`${syncStats.isHealthy ? 'Healthy' : 'Unhealthy'}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__AI Learning Statistics__**\n` +
        `> ${emoji.arrow} **Learning Patterns:** \`${aiStats?.learningPatterns || 0}\`\n` +
        `> ${emoji.arrow} **Command Suggestions:** \`${aiStats?.commandSuggestions || 0}\`\n` +
        `> ${emoji.arrow} **Auto Executions:** \`${aiStats?.autoExecutions || 0}\`\n` +
        `> ${emoji.arrow} **User Confirmations:** \`${aiStats?.userConfirmations || 0}\`\n` +
        `> ${emoji.arrow} **Learning Milestones:** \`${aiStats?.learningMilestones || 0}\`\n` +
        `> ${emoji.arrow} **Breakthroughs:** \`${aiStats?.breakthroughs || 0}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__AI System Status__**\n` +
        `> ${emoji.arrow} **AI Manager:** \`${client.aiManager ? 'Active' : 'Inactive'}\`\n` +
        `> ${emoji.arrow} **AI Core:** \`${aiCore ? 'Active' : 'Inactive'}\`\n` +
        `> ${emoji.arrow} **Communication Service:** \`${commService ? 'Active' : 'Inactive'}\`\n` +
        `> ${emoji.arrow} **Sync Service:** \`${aiManager.syncService ? 'Active' : 'Inactive'}\`\n` +
        `> ${emoji.arrow} **Health Service:** \`${aiManager.healthService ? 'Active' : 'Inactive'}\`\n` +
        `> ${emoji.arrow} **Last Updated:** \`${new Date().toLocaleString()}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__AI Features Status__**\n` +
        `> ${emoji.arrow} **Auto Learning:** \`Enabled\`\n` +
        `> ${emoji.arrow} **Command Detection:** \`Enabled\`\n` +
        `> ${emoji.arrow} **User Confirmation:** \`Enabled\`\n` +
        `> ${emoji.arrow} **Help Menu:** \`Enabled\`\n` +
        `> ${emoji.arrow} **English Only:** \`Enabled\`\n` +
        `> ${emoji.arrow} **Dynamic Commands:** \`Enabled\`\n` +
        `> ${emoji.arrow} **Auto Keywords:** \`${keywords.generated ? 'Generated' : 'Not Generated'}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Auto-Generated Keywords__**\n` +
        `> ${emoji.arrow} **Commands with Keywords:** \`${Object.keys(keywords.commands).length}\`\n` +
        `> ${emoji.arrow} **Categories:** \`${Object.keys(keywords.categories).length}\`\n` +
        `> ${emoji.arrow} **Total Keywords:** \`${Object.values(keywords.commands).flat().length}\`\n` +
        `> ${emoji.arrow} **Status:** \`${keywords.generated ? 'Ready' : 'Generating...'}\``
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Auto-Detected Categories__**\n` +
        Object.keys(keywords.categories).map(category => {
          const categoryInfo = aiCore.getCategoryInfo(category);
          return `> ${emoji.arrow} **${category.toUpperCase()}:** \`${categoryInfo.description}\``;
        }).join('\n') || `> ${emoji.arrow} **No categories detected yet**`
      )
    )
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems([{
        media: { url: image.line },
        title: "AI System Data Complete"
      }])
    );

  return message.reply({ 
    flags: MessageFlags.IsComponentsV2, 
    components: [container],
    allowedMentions: { repliedUser: false }
  });
}