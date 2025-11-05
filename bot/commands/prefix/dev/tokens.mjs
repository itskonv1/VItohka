import {
  TextDisplayBuilder,
  ContainerBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ThumbnailBuilder,
  SectionBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import TokenManager from "../../../managers/tokenManager.mjs";
import { emoji, image, color } from "../../../helpers/theme.mjs";

const CONSTANTS = Object.freeze({
  sessionTimeoutMs: 2 * 60 * 1000,
  sessionIdleMs: 60 * 1000,
  listPageSize: 10,
  removePageSize: 25,
  maxButtonsPerRow: 5,
  tokenMinLength: 50,
  tokenPattern: /^[\w-]{50,}\.[\w-]{5,}\.[\w-]{20,}$/,
});
let tokenManager = null;
const ACTIVE_SESSIONS = new Map();
const Interaction = {
  async safeDeferUpdate(i) {
    if (i.replied || i.deferred) return;
    await i.deferUpdate();
  },
  async safeEdit(message, components) {
    await message.edit({ flags: MessageFlags.IsComponentsV2, components });
  },
  stopSession(messageId, reason = "replace") {
    const current = ACTIVE_SESSIONS.get(messageId);
    if (current?.collector) current.collector.stop(reason);
    ACTIVE_SESSIONS.delete(messageId);
  },
  registerSession(messageId, collector) {
    Interaction.stopSession(messageId, "replace");
    ACTIVE_SESSIONS.set(messageId, { collector, startedAt: Date.now() });
  },
  getSessionAge(messageId) {
    const session = ACTIVE_SESSIONS.get(messageId);
    if (!session) return 0;
    return Math.floor((Date.now() - session.startedAt) / 1000);
  },
};

const UI = {
  maskToken(token) {
    if (!token || token.length <= 20) return token || "";
    return token.substring(0, 10) + "..." + token.substring(token.length - 10);
  },
  paginate(total, current, pageSize) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentSafe = Math.min(Math.max(1, current), totalPages);
    return { totalPages, current: currentSafe, start: (currentSafe - 1) * pageSize };
  },
  frame(title, build) {
    let c = new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(title ? `# ${emoji.title} __${title}__` : `# ${emoji.title}`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.main }, title: title || "Panel" }]))
      .addSeparatorComponents(new SeparatorBuilder());
    c = build(c);
    return c
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> ${emoji.tohka} *u wanna goo back to main?*`))
        .setButtonAccessory(new ButtonBuilder().setCustomId("back_to_main").setLabel("main").setStyle(ButtonStyle.Secondary))
      )
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title: title || "Panel" }]));
  },
  expired(title = "Session Expired") {
    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __${title}__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`*This interaction has expired. Run the command again to continue.*`))
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title }]));
  },
  mainMenu() {
    const buttons = [
      { id: "tokens_add", label: "Add Token" },
      { id: "tokens_remove", label: "Remove Token" },
      { id: "tokens_list", label: "List Tokens" },
      { id: "tokens_status", label: "Token Status" },
    ];
    const row = new ActionRowBuilder().addComponents(
      buttons.map(b => new ButtonBuilder().setCustomId(b.id).setLabel(b.label).setStyle(ButtonStyle.Secondary))
    );
    return new ContainerBuilder()
      .setAccentColor(color)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __Token Management__`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([
        { media: { url: image.main }, title: `${emoji.title} Token Management System`, subtitle: "Advanced Token Management" },
      ]))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        "```ansi\n" +
        "\u001b[45mStealth Mode: Enabled\u001b[0m\n" +
        "\u001b[45mStatus: Operational\u001b[0m\n" +
        "```"
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Available Actions__**\n` +
          `> **${emoji.arrow} Add Tokens**\n` +
          `> **${emoji.arrow} Remove Tokens**\n` +
          `> **${emoji.arrow} List Tokens**\n` +
          `> **${emoji.arrow} Token Status**`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Token Management System"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Stealth Mode Features__**\n` +
          `> ${emoji.arrow} **Voice Channel Monitoring:** ~~Check VCs in any server~~\n` +
          `> ${emoji.arrow} **Member Activity:** ~~Tracking Monitor user activities~~\n` +
          `> ${emoji.arrow} **Guild Information:** ~~Fetch server details~~\n` +
          `> ${emoji.arrow} **Invisible Operation:** ~~Tokens run in stealth mode~~\n` +
          `> ${emoji.arrow} **Health Monitoring:** ~~Continuous system monitorings~~`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(row)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems([{ media: { url: image.line }, title: "Token Management System" }]));
  },
  tokenList(tokens, page = 1) {
    const { current, totalPages, start } = UI.paginate(tokens.length, page, CONSTANTS.listPageSize);
    const slice = tokens.slice(start, start + CONSTANTS.listPageSize);
    const lines = slice.map((t, i) => `${start + i + 1}. \`${UI.maskToken(t)}\``).join("\n") || "*No tokens on this page*";
    return UI.frame("Token List", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Token List Information__**\n` +
          `> **${emoji.arrow} Total Tokens:** \`${tokens.length}\`\n` +
          `> **${emoji.arrow} Page:** \`${current}/${totalPages}\`\n` +
          `> **${emoji.arrow} Tokens Per Page:** \`${CONSTANTS.listPageSize}\`\n` +
          `> **${emoji.arrow} Security:** ~~Tokens are masked for safety~~\n` +
          `> **${emoji.arrow} Navigation:** ~~Use Prev/Next buttons~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Token List"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines))
    );
  },
  tokenRemove(tokens, page = 1) {
    const { current, totalPages, start } = UI.paginate(tokens.length, page, CONSTANTS.removePageSize);
    const slice = tokens.slice(start, start + CONSTANTS.removePageSize);
    const select = new StringSelectMenuBuilder()
      .setCustomId("remove_select")
      .setPlaceholder("Select a token to remove")
      .addOptions(slice.map((token, idx) => new StringSelectMenuOptionBuilder()
        .setLabel(`Token ${start + idx + 1}`)
        .setDescription(UI.maskToken(token))
        .setValue(String(start + idx))
      ));
    const prev = new ButtonBuilder().setCustomId(`remove_prev_${current}`).setLabel("Prev").setStyle(ButtonStyle.Secondary).setDisabled(current <= 1);
    const next = new ButtonBuilder().setCustomId(`remove_next_${current}`).setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(current >= totalPages);
    return UI.frame("Remove Token", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Token Removal Guide__**\n` +
          `> **${emoji.arrow} Step 1:** ~~Select token from dropdown~~\n` +
          `> **${emoji.arrow} Step 2:** ~~Confirm your selection~~\n` +
          `> **${emoji.arrow} Step 3:** ~~Token will be removed~~\n` +
          `> **${emoji.arrow} Safety:** ~~Confirmation required~~\n` +
          `> **${emoji.arrow} Navigation:** ~~Use Prev/Next for pages~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Remove Tokens"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> *${emoji.arrow} Select a token from the dropdown below to remove it*\n> -# Page ${current}/${totalPages}`))
      .addActionRowComponents(new ActionRowBuilder().addComponents(select))
      .addActionRowComponents(new ActionRowBuilder().addComponents(prev, next))
    );
  },
  confirmRemove(token, index) {
    const confirm = new ButtonBuilder().setCustomId(`confirm_${index}`).setLabel("Confirm Remove").setStyle(ButtonStyle.Secondary);
    const cancel = new ButtonBuilder().setCustomId("cancel_remove").setLabel("Cancel").setStyle(ButtonStyle.Secondary);
    return UI.frame("Confirm", (c) => c
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Confirm Removal**`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(token ? `Remove token:\n\`${UI.maskToken(token)}\`` : `There are no tokens to remove.`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Confirmation Required__**\n` +
          `> **${emoji.arrow} Token:** ~~${token ? UI.maskToken(token) : 'None'}~~\n` +
          `> **${emoji.arrow} Action:** ~~Permanent Removal~~\n` +
          `> **${emoji.arrow} Warning:** ~~Cannot be undone~~\n` +
          `> **${emoji.arrow} Effect:** ~~Client will disconnect~~\n` +
          `> **${emoji.arrow} Choice:** ~~Confirm or Cancel~~`
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Confirm Removal"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Safety Reminder__**\n` +
          `> ${emoji.arrow} **Double Check:** ~~Verify the token above~~\n` +
          `> ${emoji.arrow} **No Recovery:** ~~Must re-add if needed~~\n` +
          `> ${emoji.arrow} **Immediate Effect:** ~~Takes effect instantly~~`
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addActionRowComponents(new ActionRowBuilder().addComponents(confirm, cancel))
    );
  },
  status(status, clients) {
    const stats = tokenManager.getAggregateStats();
    const totalTokens = tokenManager.getTokens().length;
    const actualTotal = status.total > 0 ? status.total : totalTokens;
    const totalGuilds = stats.totalGuilds || 0;
    const activeClients = stats.clients || clients.length || 0;
    const avgGuilds = stats.avgGuilds ? stats.avgGuilds.toFixed(1) : '0';
    const onlineTokens = status.online || activeClients;
    const offlineTokens = status.offline || (actualTotal - onlineTokens);
    return UI.frame("Token Status Report", (c) => c
      .addSectionComponents(new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `## ${emoji.clouds} **__Health Check__**\n` +
          `> **${emoji.arrow} Success Rate:** \`${actualTotal > 0 ? ((onlineTokens / actualTotal) * 100).toFixed(1) : 0}%\`\n` +
          `> **${emoji.arrow} Ready for Operations:** \`${activeClients > 0 ? "Yes" : "No"}\`\n` +
          `> **${emoji.arrow} Stealth Mode:** \`${activeClients > 0 ? "Active" : "Inactive"}\`\n` +
          `> **${emoji.arrow} Total Guilds:** \`${totalGuilds}\`\n` +
          `> **${emoji.arrow} Avg Guilds/Client:** \`${avgGuilds}\``
        ))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(image.thumbnail).setDescription("Status"))
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Stealth Mode Status__**\n` +
        `> ${emoji.arrow} **Available Clients:** \`${activeClients}\`\n` +
        `> ${emoji.arrow} **Total Guilds (ready):** \`${totalGuilds}\`\n` +
        `> ${emoji.arrow} **Avg Guilds/Client:** \`${avgGuilds}\`\n` +
        `> ${emoji.arrow} **System Status:** \`${activeClients > 0 ? "Operational" : "Offline"}\`\n` +
        `> ${emoji.arrow} **Last Updated:** \`${new Date().toLocaleString()}\``
      ))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ${emoji.clouds} **__Token Statistics__**\n` +
        `> ${emoji.arrow} **Total Tokens:** \`${actualTotal}\` tokens loaded\n` +
        `> ${emoji.arrow} **Online Tokens:** \`${onlineTokens}\` active connections\n` +
        `> ${emoji.arrow} **Offline Tokens:** \`${offlineTokens}\` disconnected\n` +
        `> ${emoji.arrow} **Error Tokens:** \`${status.error || 0}\` with errors\n` +
        `> ${emoji.arrow} **Failed Tokens:** \`${status.failed || 0}\` failed to connect\n` +
        `> ${emoji.arrow} **Total Guilds Monitored:** \`${totalGuilds}\` servers\n` +
        `> ${emoji.arrow} **Active Clients:** \`${activeClients}\` ready clients\n` +
        `> ${emoji.arrow} **Coverage:** \`${avgGuilds}\` guilds per token`
      ))
    );
  },
};

const ErrorMapper = {
  mapAddError(err) {
    const text = String(err || "").toLowerCase();
    if (text.includes("already exists")) return "Token already exists in the system.";
    if (text.includes("invalid")) return "Invalid token provided. Please paste a valid Discord user token.";
    if (text.includes("rate") && text.includes("limit")) return "Rate limited by Discord. Try again shortly.";
    if (text.includes("network") || text.includes("fetch")) return "Network issue while validating token. Please retry.";
    return `Failed to add token: ${err || "Unknown error"}`;
  },
  validateTokenFormat(token) {
    if (!token || typeof token !== "string") return false;
    const trimmed = token.trim();
    if (trimmed.length === 0 || trimmed.length < CONSTANTS.tokenMinLength) return false;
    return CONSTANTS.tokenPattern.test(trimmed);
  },
};

const Machine = {
  async start(message, userId) {
    const state = { view: "main", listPage: 1, removePage: 1 };
    const collector = message.createMessageComponentCollector({
      time: CONSTANTS.sessionTimeoutMs,
      idle: CONSTANTS.sessionIdleMs,
      filter: (i) => i.user.id === userId,
    });
    Interaction.registerSession(message.id, collector);

    const render = async () => {
      if (state.view === "main") {
        await Interaction.safeEdit(message, [UI.mainMenu()]);
        return;
      }
      if (state.view === "list") {
        const tokens = tokenManager.getTokens();
        await Interaction.safeEdit(message, [UI.tokenList(tokens, state.listPage)]);
        return;
      }
      if (state.view === "remove") {
        const tokens = tokenManager.getTokens();
        await Interaction.safeEdit(message, [UI.tokenRemove(tokens, state.removePage)]);
        return;
      }
      if (state.view === "status") {
        const status = tokenManager.getTokenStatus();
        const clients = tokenManager.getAvailableClients();
        await Interaction.safeEdit(message, [UI.status(status, clients)]);
      }
    };

    collector.on("collect", async (i) => {
      if (i.customId === "tokens_add") {
        await Machine.addToken(i, message);
        return;
      }
      await Interaction.safeDeferUpdate(i);
      if (i.customId === "tokens_list") { state.view = "list"; state.listPage = 1; await render(); return; }
      if (i.customId === "tokens_remove") { state.view = "remove"; state.removePage = 1; await render(); return; }
      if (i.customId === "tokens_status") { state.view = "status"; await render(); return; }
      if (i.customId === "back_to_main") { state.view = "main"; await render(); return; }
      if (i.customId.startsWith("list_prev_")) { state.view = "list"; state.listPage = Math.max(1, state.listPage - 1); await render(); return; }
      if (i.customId.startsWith("list_next_")) {
        const tokens = tokenManager.getTokens();
        const { totalPages } = UI.paginate(tokens.length, state.listPage, CONSTANTS.listPageSize);
        state.view = "list"; state.listPage = Math.min(totalPages, state.listPage + 1); await render(); return;
      }
      if (i.customId.startsWith("remove_prev_")) { state.view = "remove"; state.removePage = Math.max(1, state.removePage - 1); await render(); return; }
      if (i.customId.startsWith("remove_next_")) {
        const tokens = tokenManager.getTokens();
        const { totalPages } = UI.paginate(tokens.length, state.removePage, CONSTANTS.removePageSize);
        state.view = "remove"; state.removePage = Math.min(totalPages, state.removePage + 1); await render(); return;
      }
      if (i.customId === "remove_select") {
        const tokens = tokenManager.getTokens();
        const index = parseInt(i.values?.[0] ?? "-1", 10);
        if (!Number.isNaN(index) && index >= 0 && index < tokens.length) {
          await Interaction.safeEdit(message, [UI.confirmRemove(tokens[index], index)]);
        }
        return;
      }
      if (i.customId.startsWith("confirm_")) {
        const idx = parseInt(i.customId.split("_")[1] || "-1", 10);
        const tokens = tokenManager.getTokens();
        const token = tokens[idx];
        if (token) tokenManager.removeToken(token);
        state.view = "remove";
        await render();
        return;
      }
      if (i.customId === "cancel_remove") { state.view = "remove"; await render(); return; }
    });

    collector.on("end", async () => {
      await Interaction.safeEdit(message, [UI.expired("Session Expired")]);
    });
  },
  
  async addToken(interaction, message) {
    const modal = new ModalBuilder().setCustomId("add_modal").setTitle("Add Token");
    const tokenInput = new TextInputBuilder()
      .setCustomId("token_input")
      .setLabel("Discord user token")
      .setPlaceholder("Paste your token here")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMinLength(CONSTANTS.tokenMinLength);
    modal.addComponents(new ActionRowBuilder().addComponents(tokenInput));
    await interaction.showModal(modal);
    const submitted = await interaction.awaitModalSubmit({
      time: 120000,
      filter: (i) => i.customId === "add_modal" && i.user.id === interaction.user.id,
    });
    if (!submitted) return;
    const token = submitted.fields.getTextInputValue("token_input").trim();
    if (!token || token.length === 0) {
      await submitted.reply({ content: `${emoji.no} Token cannot be empty. Please provide a valid Discord user token.`, flags: MessageFlags.Ephemeral });
      return;
    }
    if (token.length < CONSTANTS.tokenMinLength) {
      await submitted.reply({ content: `${emoji.no} Token is too short. Must be at least ${CONSTANTS.tokenMinLength} characters.`, flags: MessageFlags.Ephemeral });
      return;
    }
    if (!ErrorMapper.validateTokenFormat(token)) {
      await submitted.reply({ content: `${emoji.no} Invalid token format. Please provide a valid Discord user token.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const existingTokens = tokenManager.getTokens();
    if (existingTokens.includes(token)) {
      await submitted.reply({ content: `${emoji.no} This token already exists in the system.`, flags: MessageFlags.Ephemeral });
      return;
    }
    
    const result = await tokenManager.addToken(token).catch(error => {
      console.error('Error adding token:', error);
      return { success: false, error: error.message || 'Unknown error' };
    });
    
    if (result?.success) {
      await tokenManager.saveTokens();
      await submitted.reply({ content: `${emoji.yes} Token added for ${result.user?.username || "user"} and saved to config.`, flags: MessageFlags.Ephemeral });
    } else {
      await submitted.reply({ content: `${emoji.no} ${ErrorMapper.mapAddError(result?.error)}`, flags: MessageFlags.Ephemeral });
    }
  },
  
  async removeFlow(interaction, message) {
    const tokens = tokenManager.getTokens();
    if (tokens.length === 0) {
      await Interaction.safeEdit(message, [UI.confirmRemove(null, null)]);
      return;
    }
    let page = 1;
    await Interaction.safeEdit(message, [UI.tokenRemove(tokens, page)]);
    const collector = message.createMessageComponentCollector({
      time: CONSTANTS.sessionTimeoutMs,
      filter: (i) => i.user.id === interaction.user.id && (
        i.customId === "remove_select" || i.customId === "back_to_main" || i.customId.startsWith("remove_prev_") || i.customId.startsWith("remove_next_")
      ),
    });
    Interaction.registerSession(message.id, collector);
    collector.on("end", async (_c, reason) => {
      if (reason !== "navigate") {
        await Interaction.safeEdit(message, [UI.expired("Remove View Expired")]);
      }
    });
    collector.on("collect", async (i) => {
      await Interaction.safeDeferUpdate(i);
      if (i.customId === "back_to_main") {
        collector.stop();
        await Machine.mainMenu(i, message, { render: true });
        return;
      }
      if (i.customId.startsWith("remove_prev_") || i.customId.startsWith("remove_next_")) {
        page = i.customId.includes("prev") ? Math.max(1, page - 1) : Math.min(Math.ceil(tokens.length / CONSTANTS.removePageSize), page + 1);
        await Interaction.safeEdit(message, [UI.tokenRemove(tokens, page)]);
        return;
      }
      if (i.customId === "remove_select") {
        const index = parseInt(i.values?.[0] ?? "-1", 10);
        if (Number.isNaN(index) || index < 0 || index >= tokens.length) return;
        const token = tokens[index];
        await Interaction.safeEdit(message, [UI.confirmRemove(token, index)]);
        const confirmCollector = message.createMessageComponentCollector({
          time: 30000,
          max: 1,
          filter: (x) => x.user.id === interaction.user.id && (x.customId === `confirm_${index}` || x.customId === "cancel_remove"),
        });
        confirmCollector.on("collect", async (x) => {
          await Interaction.safeDeferUpdate(x);
          if (x.customId === "cancel_remove") {
            await Machine.removeFlow(x, message);
            return;
          }
          tokenManager.removeToken(token);
          await Interaction.safeEdit(message, [UI.confirmRemove(null, null)]);
        });
      }
    });
  },
  
  async listFlow(interaction, message) {
    const tokens = tokenManager.getTokens();
    if (tokens.length === 0) { await Interaction.safeEdit(message, [UI.tokenList([])]); return; }
    let page = 1;
    await Interaction.safeEdit(message, [UI.tokenList(tokens, page)]);
    const collector = message.createMessageComponentCollector({
      time: CONSTANTS.sessionTimeoutMs,
      filter: (i) => i.user.id === interaction.user.id && (i.customId === "back_to_main" || i.customId.startsWith("list_prev_") || i.customId.startsWith("list_next_")),
    });
    Interaction.registerSession(message.id, collector);
    collector.on("end", async (_c, reason) => {
      if (reason !== "navigate") {
        await Interaction.safeEdit(message, [UI.expired("List View Expired")]);
      }
    });
    collector.on("collect", async (i) => {
      await Interaction.safeDeferUpdate(i);
      if (i.customId === "back_to_main") { collector.stop(); await Machine.mainMenu(i, message, { render: true }); return; }
      if (i.customId.startsWith("list_prev_") || i.customId.startsWith("list_next_")) {
        page = i.customId.includes("prev") ? Math.max(1, page - 1) : Math.min(Math.ceil(tokens.length / CONSTANTS.listPageSize), page + 1);
        await Interaction.safeEdit(message, [UI.tokenList(tokens, page)]);
      }
    });
  },
  
  async mainMenu(interaction, message, options = { render: false }) {
    if (options?.render) { await Interaction.safeEdit(message, [UI.mainMenu()]); }
    const allowedUserId = interaction?.user?.id || message?.interaction?.user?.id || message?.author?.id;
    const allowedIds = new Set(["tokens_add", "tokens_remove", "tokens_list", "tokens_status", "back_to_main"]);
    const collector = message.createMessageComponentCollector({
      time: CONSTANTS.sessionTimeoutMs,
      filter: (i) => (!allowedUserId || i.user.id === allowedUserId) && allowedIds.has(i.customId),
    });
    Interaction.registerSession(message.id, collector);
    collector.on("end", async (_c, reason) => {
      if (reason !== "navigate") {
        await Interaction.safeEdit(message, [UI.expired("Token Menu Expired")]);
      }
    });
    collector.on("collect", async (i) => {
      if (i.customId === "tokens_add") {
        collector.stop("navigate");
        if (!i.replied && !i.deferred) await Machine.addToken(i, message);
        return;
      }
      await Interaction.safeDeferUpdate(i);
      switch (i.customId) {
        case "tokens_remove":
          collector.stop("navigate");
          await Machine.removeFlow(i, message);
          break;
        case "tokens_list":
          collector.stop("navigate");
          await Machine.listFlow(i, message);
          break;
        case "tokens_status":
          collector.stop("navigate");
          const status = tokenManager.getTokenStatus();
          const clients = tokenManager.getAvailableClients();
          await Interaction.safeEdit(message, [UI.status(status, clients)]);
          break;
        case "back_to_main":
          await Machine.mainMenu(i, message, { render: true });
          break;
      }
    });
  },
};

export default {
  name: "tokens",
  description: "Manage user tokens for stealth mode operations",
  aliases: ["token", "usertokens", "stealthtokens"],
  usage: "tokens",
  examples: ["tokens"],
  category: "dev",
  
  async execute(message) {
    const { client } = message;
    const devIds = Array.isArray(client.config?.bot?.devIds) ? client.config.bot.devIds : [];
    if (devIds.length === 0 || !devIds.includes(message.author.id)) {
      const container = new ContainerBuilder()
        .setAccentColor(color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${emoji.title} __Developer Only Command__`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
          `${emoji.arrow} This command is restricted to the bot developer.\n` +
          `${emoji.arrow} Developer${devIds.length > 1 ? "s" : ""}: ${devIds.length > 0 ? devIds.map(id => `<@${id}>`).join(" • ") : "\`Not set in config\`"}`
        ));
      return message.reply({ flags: MessageFlags.IsComponentsV2, components: [container], allowedMentions: { repliedUser: false } });
    }
    if (client.tokenHandler) {
      tokenManager = client.tokenHandler.tokenManager;
    } else {
      tokenManager = new TokenManager();
      if (tokenManager.getTokens().length === 0) {
        await tokenManager.loadTokens();
      }
    }

    const response = await message.reply({ flags: MessageFlags.IsComponentsV2, components: [UI.mainMenu()], allowedMentions: { repliedUser: false } });
    await Machine.start(response, message.author?.id);
  },
};
