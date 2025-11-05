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
import { emoji, color } from "../../../helpers/theme.mjs";
import TokenManager from '../../../managers/tokenManager.mjs';
import { generateTopMembersCard } from '../../../theme/design/topmembersCard.mjs';

function aggregateAllGuilds(primaryClient) {
	const tokenManager = primaryClient.tokenHandler?.tokenManager || new TokenManager();
	const clients = [primaryClient, ...tokenManager.getAvailableClients()];
	const map = new Map();
	for (const c of clients) {
		for (const [gid, g] of c.guilds.cache) {
			const memberCount = g.memberCount || g.approximateMemberCount || 0;
			const existing = map.get(gid);
			if (!existing || memberCount > (existing.memberCount || 0)) {
				map.set(gid, {
					id: gid,
					name: g.name,
					memberCount,
					icon: g.iconURL?.({ dynamic: true, size: 256 }) || null,
					metric: memberCount,
				});
			}
		}
	}
	return Array.from(map.values());
}

function buildTopmembersContainer({ fileName, mediaTitle, promptText, buttonId, buttonLabel, buttonDisabled = false }) {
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
	name: 'topmembers',
	description: 'Show global top 10 servers by members',
	aliases: ['topusers', 'topmembers', 'topguildmembers'],
	category: 'leaderboard',
	cooldown: 5,
	usage: 'topmembers',
	examples: ['topmembers'],

	async execute(message) {
		const { client } = message;
		const loading = await message.reply({
			flags: MessageFlags.IsComponentsV2,
			components: [
				new ContainerBuilder()
					.setAccentColor(color)
					.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emoji.clouds} **Gathering servers...**`))
			],
			allowedMentions: { repliedUser: false },
		});

		const guilds = aggregateAllGuilds(client)
			.sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0))
			.slice(0, 20);

		const page1 = guilds.slice(0, 10);
		const page2 = guilds.slice(10, 20);
		const buf1 = await generateTopMembersCard(page1, { title: 'TOP SERVERS BY MEMBERS', subtitle: 'All tokens combined', valueLabel: 'members', maxRows: 10, rankOffset: 0 });
		const buf2 = await generateTopMembersCard(page2, { title: 'TOP SERVERS BY MEMBERS', subtitle: 'All tokens combined', valueLabel: 'members', maxRows: 10, rankOffset: 10 });
		const fileName1 = 'topmembers_p1.png';
		const fileName2 = 'topmembers_p2.png';
		const file1 = new AttachmentBuilder(buf1, { name: fileName1 });
		const file2 = new AttachmentBuilder(buf2, { name: fileName2 });
		const hasNextPage = page2.length > 0;
		const container = buildTopmembersContainer({
			fileName: fileName1,
			mediaTitle: 'Page 1 • #1–#10',
			promptText: `> *${emoji.tohka} u wanna see next 10 servers?*`,
			buttonId: hasNextPage ? 'topmembers_next' : null,
			buttonLabel: 'Next',
			buttonDisabled: !hasNextPage
		});
		
		const msg = await loading.edit({ flags: MessageFlags.IsComponentsV2, components: [container], files: [file1] });
		
		const collector = msg.createMessageComponentCollector({ time: 300000 });
		let currentPage = 1;
		collector.on('collect', async (interaction) => {
			if (interaction.customId === 'topmembers_next') {
				const nextContainer = buildTopmembersContainer({
					fileName: fileName2,
					mediaTitle: 'Page 2 • #11–#20',
					promptText: `> *${emoji.tohka} u wanna go back to page 1?*`,
					buttonId: 'topmembers_back',
					buttonLabel: 'Back'
				});
				await interaction.update({ components: [nextContainer], files: [file2] });
				currentPage = 2;
			} else if (interaction.customId === 'topmembers_back') {
				const backContainer = buildTopmembersContainer({
					fileName: fileName1,
					mediaTitle: 'Page 1 • #1–#10',
					promptText: `> *${emoji.tohka} u wanna see next 10 servers?*`,
					buttonId: 'topmembers_next',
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
