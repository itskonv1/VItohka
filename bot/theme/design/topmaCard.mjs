import { createCanvas, loadImage } from "@napi-rs/canvas";
import { getFont, getPrimaryFontFamily } from '../../core/loaders/FontLoader.mjs';

const IMAGE_CACHE = new Map();
const COLORS = {
	border: 'rgba(180,120,255,0.85)',
	overlayTop: 'rgba(20,0,45,0.82)',
	overlayBottom: 'rgba(4,0,12,0.92)',
	divider: 'rgba(255,255,255,0.16)',
	text: '#FFFFFF',
	subtitle: '#D6C8FF',
	panelStroke: 'rgba(210,190,245,0.8)'
};

function clamp(value, min, max) {
	return Math.max(min, Math.min(max, value));
}

function getDynamicFontSize(baseSize, text, maxWidth, ctx) {
	let fontSize = baseSize;
	ctx.font = getFont(fontSize, '800', 'Rubik', 'italic');
	
	while (ctx.measureText(text).width > maxWidth && fontSize > 12) {
		fontSize -= 2;
		ctx.font = getFont(fontSize, '800', 'Rubik', 'italic');
	}
	
	return fontSize;
}

async function loadImageCached(url) {
	if (!url) return null;
	if (IMAGE_CACHE.has(url)) return IMAGE_CACHE.get(url);
	try {
		const img = await loadImage(url);
		IMAGE_CACHE.set(url, img);
		return img;
	} catch {
		return null;
	}
}

function drawRoundedRect(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.quadraticCurveTo(x + w, y, x + w, y + r);
	ctx.lineTo(x + w, y + h - r);
	ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	ctx.lineTo(x + r, y + h);
	ctx.quadraticCurveTo(x, y + h, x, y + h - r);
	ctx.lineTo(x, y + r);
	ctx.quadraticCurveTo(x, y, x + r, y);
	ctx.closePath();
}

export async function generateTopGuildsCard(guilds, opts = {}) {
	const width = clamp(Number(opts.width) || 2000, 900, 2600);
	const rowHeight = clamp(Number(opts.rowHeight) || 140, 90, 220);
	const rowSpacing = clamp(Number(opts.rowSpacing) || 18, 8, 40);
	const maxRows = clamp(Number(opts.maxRows) || 10, 1, 25);
	const rankOffset = Number(opts.rankOffset) || 0;
	const totalHeight = 240 + (rowHeight + rowSpacing) * Math.min(guilds.length, maxRows);

	const canvas = createCanvas(width, totalHeight);
	const ctx = canvas.getContext('2d');

	const bgUrl = opts.backgroundImage || 'https://i.pinimg.com/736x/1a/dc/48/1adc482fa2dc6b7a5cbf50fc49e9a9d9.jpg';
	try {
		const bgImg = await loadImageCached(bgUrl);
		const s = Math.max(width / bgImg.width, totalHeight / bgImg.height);
		const dw = Math.floor(bgImg.width * s);
		const dh = Math.floor(bgImg.height * s);
		const dx = Math.floor((width - dw) / 2);
		const dy = Math.floor((totalHeight - dh) / 2);
		ctx.drawImage(bgImg, dx, dy, dw, dh);
	} catch {
		ctx.fillStyle = '#120016';
		ctx.fillRect(0, 0, width, totalHeight);
	}

	const overlay = ctx.createLinearGradient(0, 0, 0, totalHeight);
	overlay.addColorStop(0, COLORS.overlayTop);
	overlay.addColorStop(1, COLORS.overlayBottom);
	ctx.fillStyle = overlay;
	ctx.fillRect(0, 0, width, totalHeight);
	ctx.strokeStyle = COLORS.border;
	ctx.lineWidth = 6;
	ctx.strokeRect(3, 3, width - 6, totalHeight - 6);

	ctx.fillStyle = COLORS.text;
	ctx.textAlign = 'center';
	ctx.shadowColor = 'rgba(180,0,255,0.9)';
	ctx.shadowBlur = 16;
ctx.font = getFont(84, '800', 'Rubik', 'italic');
ctx.fillText(opts.title || 'TOP VOICE SERVERS', Math.floor(width / 2), 110);
	ctx.shadowBlur = 0;
ctx.fillStyle = COLORS.subtitle;
ctx.font = getFont(40, '900', 'Rubik', 'italic');
ctx.fillText(opts.subtitle || 'VI Platform', Math.floor(width / 2), 180);

let y = 300;
    const left = 90;
    const baseIconSize = Math.floor(rowHeight * 0.98);
    const iconX = left + 150;
    const maxIconSize = baseIconSize * 1.05;
    const nameStartX = iconX + maxIconSize + 70;
	const rightPanelW = Math.max(170, Math.floor(rowHeight * 0.9));
	const rightPanelX = width - rightPanelW - left;
	const colors = ['#FFD700', '#C0C0C0', '#CD7F32'];

	for (let i = 0; i < maxRows; i++) {
		const g = guilds[i];
		if (!g || typeof g !== 'object') {
			y += rowHeight + rowSpacing;
			continue;
		}
		const rank = rankOffset + i + 1;

		ctx.strokeStyle = COLORS.divider;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(left, y - rowHeight / 2 - rowSpacing / 2);
		ctx.lineTo(width - left, y - rowHeight / 2 - rowSpacing / 2);
		ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = colors[rank - 1] || '#FFFFFF';
        const rankFontScale = rank === 1 ? 0.46 : 0.36;
        ctx.font = getFont(Math.floor(rowHeight * rankFontScale), '800', 'Rubik', 'italic');
        ctx.fillText(`#${rank}`, left + 45, y + 6);

		try {
			if (g.icon) {
				const avatar = await loadImageCached(g.icon);
                const size = baseIconSize * (rank === 1 ? 1.05 : 1);
                const ix = iconX;
				const iy = y - Math.floor(size / 2);
				ctx.save();
				drawRoundedRect(ctx, ix, iy, size, size, Math.floor(size * 0.2));
				ctx.clip();
                ctx.shadowColor = 'rgba(0,0,0,0.6)';
                ctx.shadowBlur = rank <= 3 ? 13 : 12;
                ctx.drawImage(avatar, ix, iy, size, size);
				ctx.restore();
				const iconBorders = ['rgba(255,215,0,0.9)', 'rgba(192,192,192,0.9)', 'rgba(205,127,50,0.9)'];
				ctx.strokeStyle = iconBorders[rank - 1] || 'rgba(200,140,255,0.9)';
				ctx.lineWidth = rank <= 3 ? 5 : 4;
				drawRoundedRect(ctx, ix, iy, size, size, Math.floor(size * 0.2));
				ctx.stroke();
			}
		} catch {}

        ctx.textAlign = 'left';
        ctx.fillStyle = colors[rank - 1] || '#FFFFFF';
        ctx.shadowColor = rank <= 3 ? 'rgba(0,0,0,0.8)' : 'rgba(190,140,255,0.6)';
        ctx.shadowBlur = rank <= 3 ? 12 : 8;
        const nameScale = 0.42;
        ctx.font = getFont(Math.floor(rowHeight * nameScale), '800', 'ChangaOne', 'italic');
		let name = (typeof g.name === 'string' && g.name) ? g.name : `Server ${rank}`;
		while (ctx.measureText(name + '...').width > rightPanelX - nameStartX - 20 && name.length > 0) name = name.slice(0, -1);
		if (g.name && name.length < g.name.length) name += '...';
		ctx.fillText(name, nameStartX, y + 12);
		ctx.shadowBlur = 0;

		const panelY = y - Math.floor(rowHeight / 2);
		ctx.save();
		drawRoundedRect(ctx, rightPanelX, panelY, rightPanelW, rowHeight, 16);
        const pg = ctx.createLinearGradient(rightPanelX, panelY, rightPanelX, panelY + rowHeight);
        pg.addColorStop(0, 'rgba(128, 0, 160, 0.95)');
        pg.addColorStop(1, 'rgba(57, 0, 90, 0.95)');
		ctx.fillStyle = pg;
		ctx.fill();
        ctx.strokeStyle = 'rgba(180, 120, 255, 0.95)';
		ctx.lineWidth = 4;
		ctx.stroke();
		ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = colors[rank - 1] || '#F6E6FF';
		const metric = Number.isFinite(g?.metric) ? g.metric : Number(g?.memberCount) || 0;
        const metricText = String(metric);
        const baseMetricScale = rank === 1 ? 0.54 : 0.44;
        const baseFontSize = Math.floor(rowHeight * baseMetricScale);
        const maxWidth = rightPanelW - 20;
        const dynamicFontSize = getDynamicFontSize(baseFontSize, metricText, maxWidth, ctx);
        ctx.font = getFont(dynamicFontSize, '800', 'Rubik', 'italic');
        const prevBaseline = ctx.textBaseline;
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 6;
        ctx.fillText(metricText, rightPanelX + Math.floor(rightPanelW / 2), y);
        ctx.shadowBlur = 0;
        ctx.textBaseline = prevBaseline || 'alphabetic';

		y += rowHeight + rowSpacing;
	}

	return canvas.toBuffer('image/png');
}

export async function generateTopVoiceCard(guilds, opts = {}) {
	return await generateTopGuildsCard(guilds, {
		...opts,
		title: opts.title || 'TOP VOICE SERVERS',
		subtitle: opts.subtitle || 'VI Platform',
		valueLabel: opts.valueLabel || 'in voice'
	});
}
