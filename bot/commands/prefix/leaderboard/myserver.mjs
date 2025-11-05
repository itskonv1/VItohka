import { ContainerBuilder, TextDisplayBuilder, MessageFlags } from "discord.js";
import { generateMyServerCard } from '../../../theme/design/myserverCard.mjs';
import { emoji, color } from '../../../helpers/theme.mjs';
import TokenManager from '../../../managers/tokenManager.mjs';
import DataManager from '../../../managers/dataManager.mjs';

const AGGREGATION_TIMEOUT_MS = 1000;
const VOICE_BUDGET_MS = 1000;
const MAX_CANDIDATES = 80;

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const isVoiceLike = channel => {
	const t = channel?.type;
	if (t === 2 || t === 13) return true;
	if (t === 'GUILD_VOICE' || t === 'GUILD_STAGE_VOICE') return true;
	if (t === 'GuildVoice' || t === 'GuildStageVoice') return true;
	if (typeof t === 'string' && /voice/i.test(t)) return true;
	return false;
};

const getTokenClients = async primaryClient => {
	const tokenManager = primaryClient.tokenHandler?.tokenManager;
	if (!tokenManager) return [];
	return tokenManager.getAvailableClients();
};

const aggregateAllGuilds = async primaryClient => {
	const dm = new DataManager(primaryClient);
	const guildData = await Promise.race([dm.getAllGuilds(), delay(AGGREGATION_TIMEOUT_MS).then(() => null)]);
	const { botGuilds = [], tokenGuilds = [] } = guildData || {};
	const combined = guildData ? [...botGuilds, ...tokenGuilds] : [];
	const map = new Map();

	for (const g of combined) {
		const info = g.guildInfo || g;
		const gid = info.id || info.guildId || info._id || info?.guildInfo?.id;
		if (!gid) continue;
			const name = info.name || info.guildName || String(gid);
			const memberCount = info.memberCount || info.approximateMemberCount || 0;
			const icon = info.icon || null;
			const existing = map.get(gid);
			map.set(gid, {
				id: gid,
				name: existing?.name || name,
				memberCount: Math.max(memberCount, existing?.memberCount || 0),
				icon: existing?.icon || icon,
			});
		}

		const tokenClients = await getTokenClients(primaryClient);
		const clients = [primaryClient, ...tokenClients];
		for (const c of clients) {
			const guildsMap = c.guilds?.cache || new Map();
			for (const [gid, g] of guildsMap) {
				if (!gid) continue;
				const existing = map.get(gid);
				const name = g?.name || existing?.name || String(gid);
				const memberCount = Math.max(g?.memberCount || g?.approximateMemberCount || 0, existing?.memberCount || 0);
				const icon = existing?.icon || g?.iconURL?.({ dynamic: true, size: 256 }) || null;
				map.set(gid, { id: gid, name, memberCount, icon });
			}
		}

	return Array.from(map.values());
};

const aggregateVoiceParticipants = async primaryClient => {
	const seed = await aggregateAllGuilds(primaryClient);
	const seedSorted = seed.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0));
	const candidates = seedSorted.slice(0, MAX_CANDIDATES);
	const idSet = new Set(candidates.map(g => g.id));
	const tokenClients = await getTokenClients(primaryClient);
	const clients = [primaryClient, ...tokenClients];
	const map = new Map();
	const budgetEnd = Date.now() + VOICE_BUDGET_MS;

	for (const c of clients) {
		let guildsMap = c?.guilds?.cache;
		if (!guildsMap || typeof guildsMap[Symbol.iterator] !== 'function') guildsMap = new Map();
		for (const [gid, g] of guildsMap) {
			if (!idSet.has(gid)) continue;
			let voiceCount = 0;
			const channels = g?.channels?.cache;
			if (channels && typeof channels[Symbol.iterator] === 'function') {
				for (const [, ch] of channels) {
					if (isVoiceLike(ch)) {
						const size = ch?.members?.size ?? 0;
						voiceCount += size;
					}
				}
			}
			const base = candidates.find(x => x.id === gid) || { id: gid, name: g?.name || String(gid), icon: g?.iconURL?.({ dynamic: true, size: 256 }) || null, memberCount: g?.memberCount || 0 };
			const existing = map.get(gid);
			map.set(gid, {
				id: gid,
				name: base.name,
				icon: base.icon,
				memberCount: base.memberCount,
				metric: Math.max(voiceCount, existing?.metric || 0),
			});
			if (Date.now() > budgetEnd) break;
		}
		if (Date.now() > budgetEnd) break;
	}

	return Array.from(map.values());
};

export default {
	name: "myserver",
	description: "Shows your server's position in the leaderboard",
	category: "leaderboard",
	cooldown: 10,
	usage: "myserver",
	aliases: ["ms", "serverpos", "mypos"],
	async execute(message, args, client) {
		if (!message.guild) return;

		const loadingContainer = new ContainerBuilder()
			.setAccentColor(color)
			.addTextDisplayComponents(
				new TextDisplayBuilder().setContent(
					`# ${emoji.title} **Loading Server Position**`
				)
			);

		const loadingMessage = await message.reply({
			flags: MessageFlags.IsComponentsV2,
			components: [loadingContainer],
			allowedMentions: { repliedUser: false }
		});

		const allGuilds = await aggregateVoiceParticipants(client);
		const sortedGuilds = allGuilds.sort((a, b) => (b.metric || 0) - (a.metric || 0));
		const currentGuildId = message.guild.id;
		const guildIndex = sortedGuilds.findIndex(g => g.id === currentGuildId);
		const position = guildIndex >= 0 ? guildIndex + 1 : 0;
		const currentGuild = sortedGuilds.find(g => g.id === currentGuildId);
		const voiceCount = currentGuild?.metric || 0;
		
		const guildData = {
			name: message.guild.name,
			icon: message.guild.iconURL({ extension: 'png', size: 512 }),
			memberCount: voiceCount
		};

		const imageBuffer = await generateMyServerCard(guildData, position || 1, allGuilds.length);
		
		await loadingMessage.delete();
		
		await message.reply({
			files: [{ name: 'myserver.png', attachment: imageBuffer }],
			allowedMentions: { repliedUser: false }
		});
	}
};