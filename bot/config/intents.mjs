import { GatewayIntentBits, Partials } from "discord.js";

const createIntentConfiguration = () => {
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildIntegrations,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.AutoModerationConfiguration,
    GatewayIntentBits.AutoModerationExecution,
    GatewayIntentBits.GuildMessageTyping,
    GatewayIntentBits.DirectMessageReactions,
    GatewayIntentBits.DirectMessageTyping,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessageReactions
  ];

  const partials = [
    Partials.Channel,
    Partials.GuildMember,
    Partials.Message,
    Partials.User,
    Partials.Reaction,
    Partials.GuildScheduledEvent,
    Partials.ThreadMember,
    Partials.Poll,
    Partials.PollAnswer,
    Partials.SoundboardSound
  ];

  return {
    intents,
    partials,
    getIntentArray: () => intents,
    getPartialsArray: () => partials,
    hasIntent: (intent) => intents.includes(intent),
    hasPartial: (partial) => partials.includes(partial)
  };
};

export default createIntentConfiguration();
