import {
  AttachmentBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  ButtonBuilder,
  ButtonStyle,
  SectionBuilder,
} from "discord.js";
import { emoji, color, image } from "../../../helpers/theme.mjs";
import { generateTopVoiceCard } from '../../../theme/design/topmaCard.mjs';
import DataManager from '../../../managers/dataManager.mjs';
import TokenManager from '../../../managers/tokenManager.mjs';

const AGGREGATION_TIMEOUT_MS = 1000;
const VOICE_BUDGET_MS = 1000;
const MAX_CANDIDATES = 80;
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function isVoiceLike(channel) {
	const t = channel?.type;
	if (t === 2 || t === 13) return true;
	if (t === 'GUILD_VOICE' || t === 'GUILD_STAGE_VOICE') return true;
	if (t === 'GuildVoice' || t === 'GuildStageVoice') return true;
	if (typeof t === 'string' && /voice/i.test(t)) return true;
	return false;
}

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

async function aggregateVoiceParticipants(primaryClient) {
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
}

function buildTopmaContainer({ fileName, mediaTitle, promptText, buttonId, buttonLabel, buttonDisabled = false }) {
	const builder = new ContainerBuilder()
		.setAccentColor(color)
		.addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: `attachment://${fileName}` }, title: mediaTitle }));

	if (buttonId) {
		const button = new ButtonBuilder()
			.setCustomId(buttonId)
			.setLabel(buttonLabel)
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(buttonDisabled);
		const section = new SectionBuilder()
			.addTextDisplayComponents(new TextDisplayBuilder().setContent(promptText))
			.setButtonAccessory(button);
		builder.addSectionComponents(section);
	}

	return builder;
}

export default {
	name: 'topma',
	description: 'Show global top 10 servers',
	aliases: ['topvoice', 'topvc'],
	category: 'leaderboard',
    cooldown: 5,
	usage: 'topma',
	examples: ['topma'],

  async execute(message) {
    const { client } = message;
    const loading = await message.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [
        new ContainerBuilder()
          .setAccentColor(color)
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.clouds} **Generating voice leaderboard...**`))
      ],
      allowedMentions: { repliedUser: false },
    });

		let byVoice = (await aggregateVoiceParticipants(client))
			.sort((a, b) => (b.metric || 0) - (a.metric || 0))
			.slice(0, 20);
		if (byVoice.length === 0 || byVoice.every(g => (g.metric || 0) === 0)) {
			const allGuilds = (await aggregateAllGuilds(client))
				.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0))
				.slice(0, 20)
				.map(g => ({ ...g, metric: 0 }));
			byVoice = allGuilds;
		}

		const hasRows = Array.isArray(byVoice) && byVoice.length > 0;
		const page1 = hasRows ? byVoice.slice(0, 10) : [];
		const page2 = hasRows ? byVoice.slice(10, 20) : [];
		const buf1 = await generateTopVoiceCard(
			page1.map(g => ({ ...g, metric: g.metric || 0 })),
			{ width: 2200, rowHeight: 180, watermark: 'VI PLATFORM', subtitleStyle: 'italic', maxRows: 10, rankOffset: 0 }
		);
		const buf2 = await generateTopVoiceCard(
			page2.map(g => ({ ...g, metric: g.metric || 0 })),
			{ width: 2200, rowHeight: 180, watermark: 'VI PLATFORM', subtitleStyle: 'italic', maxRows: 10, rankOffset: 10 }
		);
		const fileName1 = 'topma_p1.png';
		const fileName2 = 'topma_p2.png';
		const file1 = new AttachmentBuilder(buf1, { name: fileName1 });
		const file2 = new AttachmentBuilder(buf2, { name: fileName2 });

		const hasNextPage = page2.length > 0;
		const container = buildTopmaContainer({
			fileName: fileName1,
			mediaTitle: 'Page 1 • #1–#10',
			promptText: `> *${emoji.tohka} u wanna see next 10 servers?*`,
			buttonId: hasNextPage ? 'topma_next' : null,
			buttonLabel: 'Next',
			buttonDisabled: !hasNextPage
		});
		
		const msg = await loading.edit({ flags: MessageFlags.IsComponentsV2, components: [container], files: [file1] });
		
		const collector = msg.createMessageComponentCollector({ time: 300000 });
		let currentPage = 1;
		collector.on('collect', async (interaction) => {
			if (interaction.customId === 'topma_next') {
				const nextContainer = buildTopmaContainer({
					fileName: fileName2,
					mediaTitle: 'Page 2 • #11–#20',
					promptText: `> *${emoji.tohka} u wanna go back to page 1?*`,
					buttonId: 'topma_back',
					buttonLabel: 'Back'
				});
				await interaction.update({ components: [nextContainer], files: [file2] });
				currentPage = 2;
			} else if (interaction.customId === 'topma_back') {
				const backContainer = buildTopmaContainer({
					fileName: fileName1,
					mediaTitle: 'Page 1 • #1–#10',
					promptText: `> *${emoji.tohka} u wanna see next 10 servers?*`,
					buttonId: 'topma_next',
					buttonLabel: 'Next'
				});
				await interaction.update({ components: [backContainer], files: [file1] });
				currentPage = 1;
			}
		});

		collector.on('end', async () => {
			
		});
		
		return msg;
	},
};
