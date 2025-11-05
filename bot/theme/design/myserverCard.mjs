import { createCanvas, loadImage } from "@napi-rs/canvas";
import { getFont } from '../../core/loaders/FontLoader.mjs';

const IMAGE_CACHE = new Map();	

const THEME = {
	colors: {
		border: 'rgba(18, 3, 37, 0.85)',
		overlayTop: 'rgba(20,0,45,0.82)',
		overlayBottom: 'rgba(4,0,12,0.92)',
		background: '#120016',
		purpleShadow: 'rgba(84, 14, 170, 0.8)',
		darkPurpleShadow: 'rgba(80, 0, 120, 0.8)',
		rankColors: ['#FFD700', '#C0C0C0', '#CD7F32']
	},
	config: {
		card: { width: 1200, height: 140, padding: 40, borderWidth: 4, clipSize: 15 },
		icon: { size: 130, borderRadius: 0.2, borderWidth: 3, shadowBlur: 8 },
		title: { fontSize: 50, fontWeight: '900', fontFamily: 'Rubik', fontStyle: 'italic' },
		rank: { fontSize: 52, fontWeight: '900', fontFamily: 'Rubik', fontStyle: 'italic' },
		memberCount: { fontSize: 52, fontWeight: '900', fontFamily: 'Rubik', fontStyle: 'italic' }
	}
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const getDynamicFontSize = (baseSize, text, maxWidth, ctx, fontFamily = 'Rubik', fontWeight = '800', fontStyle = 'italic') => {
	let fontSize = baseSize;
	ctx.font = getFont(fontSize, fontWeight, fontFamily, fontStyle);
	while (ctx.measureText(text).width > maxWidth && fontSize > 12) {
		fontSize -= 2;
		ctx.font = getFont(fontSize, fontWeight, fontFamily, fontStyle);
	}
	return fontSize;
};

const loadImageCached = async (url) => {
	if (!url || IMAGE_CACHE.has(url)) return IMAGE_CACHE.get(url);
	try {
		const img = await loadImage(url);
		IMAGE_CACHE.set(url, img);
		return img;
	} catch {
		return null;
	}
};

const drawClippedRect = (ctx, x, y, w, h, clipSize) => {
	ctx.beginPath();
	ctx.moveTo(x + clipSize, y);
	ctx.lineTo(x + w - clipSize, y);
	ctx.lineTo(x + w, y + clipSize);
	ctx.lineTo(x + w, y + h - clipSize);
	ctx.lineTo(x + w - clipSize, y + h);
	ctx.lineTo(x + clipSize, y + h);
	ctx.lineTo(x, y + h - clipSize);
	ctx.lineTo(x, y + clipSize);
	ctx.closePath();
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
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
};

const applyShadow = (ctx, color, blur, offsetX = 0, offsetY = 0) => {
	ctx.shadowColor = color;
	ctx.shadowBlur = blur;
	ctx.shadowOffsetX = offsetX;
	ctx.shadowOffsetY = offsetY;
};

const clearShadow = (ctx) => {
	ctx.shadowBlur = 0;
	ctx.shadowOffsetX = 0;
	ctx.shadowOffsetY = 0;
};

const drawBackground = async (ctx, width, height, backgroundUrl) => {
	ctx.save();
	drawClippedRect(ctx, 0, 0, width, height, THEME.config.card.clipSize);
	ctx.clip();
	
	const bgImg = await loadImageCached(backgroundUrl);
	if (bgImg) {
		const scale = Math.max(width / bgImg.width, height / bgImg.height);
		const [dw, dh] = [bgImg.width * scale, bgImg.height * scale].map(Math.floor);
		const [dx, dy] = [(width - dw) / 2, (height - dh) / 2].map(Math.floor);
		ctx.drawImage(bgImg, dx, dy, dw, dh);
	} else {
		ctx.fillStyle = THEME.colors.background;
		ctx.fillRect(0, 0, width, height);
	}
	ctx.restore();
};

const drawCardBorder = (ctx, width, height, borderWidth) => {
	ctx.save();
	drawClippedRect(ctx, 0, 0, width, height, THEME.config.card.clipSize);
	ctx.clip();
	
	ctx.filter = 'blur(2px)';
	const overlay = ctx.createLinearGradient(0, 0, 0, height);
	overlay.addColorStop(0, THEME.colors.overlayTop);
	overlay.addColorStop(1, THEME.colors.overlayBottom);
	ctx.fillStyle = overlay;
	ctx.fillRect(0, 0, width, height);
	ctx.restore();
	
	ctx.strokeStyle = THEME.colors.border;
	ctx.lineWidth = borderWidth;
	drawClippedRect(ctx, borderWidth/2, borderWidth/2, width - borderWidth, height - borderWidth, THEME.config.card.clipSize);
	ctx.stroke();
};

const drawText = (ctx, text, x, y, fontSize, fontWeight, fontFamily, fontStyle, color, shadowColor, shadowBlur, shadowOffsetX, shadowOffsetY) => {
	ctx.textAlign = 'center';
	ctx.fillStyle = color;
	ctx.font = getFont(fontSize, fontWeight, fontFamily, fontStyle);
	applyShadow(ctx, shadowColor, shadowBlur, shadowOffsetX, shadowOffsetY);
	ctx.fillText(text, x, y);
	clearShadow(ctx);
};

const drawRankNumber = (ctx, position, x, y, sizes) => {
	const rankColor = THEME.colors.rankColors[position - 1] || '#FFFFFF';
	const fontSize = sizes.rank.fontSize * (position === 1 ? 1.2 : 1.0);
	drawText(ctx, `#${position}`, x, y + 12, fontSize, sizes.rank.fontWeight, sizes.rank.fontFamily, sizes.rank.fontStyle, rankColor, THEME.colors.purpleShadow, 12, 2, 2);
};

const drawGuildIcon = async (ctx, guild, position, x, y, sizes) => {
	if (!guild.icon) return;
	
	const avatar = await loadImageCached(guild.icon);
	if (!avatar) return;
	
	const iconSize = sizes.icon.size * (position === 1 ? 1.05 : 1);
	const borderRadius = Math.floor(iconSize * sizes.icon.borderRadius);
	const iconY = y - Math.floor(iconSize / 2);
	
	ctx.save();
	drawRoundedRect(ctx, x, iconY, iconSize, iconSize, borderRadius);
	ctx.clip();
	applyShadow(ctx, 'rgba(0,0,0,0.6)', sizes.icon.shadowBlur);
	ctx.drawImage(avatar, x, iconY, iconSize, iconSize);
	ctx.restore();
	
	const iconBorders = ['rgba(255,215,0,0.9)', 'rgba(192,192,192,0.9)', 'rgba(205,127,50,0.9)'];
	ctx.strokeStyle = iconBorders[position - 1] || 'rgba(36, 14, 56, 0.9)';
	ctx.lineWidth = sizes.icon.borderWidth;
	drawRoundedRect(ctx, x, iconY, iconSize, iconSize, borderRadius);
	ctx.stroke();
};

const drawGuildName = (ctx, guild, position, x, y, maxWidth, sizes) => {
	const rankColor = THEME.colors.rankColors[position - 1] || '#FFFFFF';
	const fullName = guild.name || `Server ${position}`;
	
	ctx.font = getFont(sizes.title.fontSize, sizes.title.fontWeight, sizes.title.fontFamily, sizes.title.fontStyle);
	const textMetrics = ctx.measureText(fullName);
	
	let displayName = fullName;
	if (textMetrics.width > maxWidth) {
		const words = fullName.split(' ');
		if (words.length > 1) {
			displayName = words.slice(0, 2).join(' ') + '...';
		} else {
			displayName = fullName.substring(0, Math.floor(fullName.length * maxWidth / textMetrics.width)) + '...';
		}
	}
	
	const dynamicFontSize = getDynamicFontSize(sizes.title.fontSize, displayName, maxWidth, ctx, sizes.title.fontFamily, sizes.title.fontWeight, sizes.title.fontStyle);
	drawText(ctx, displayName, x + maxWidth/2, y + 8, dynamicFontSize, sizes.title.fontWeight, sizes.title.fontFamily, sizes.title.fontStyle, rankColor, THEME.colors.purpleShadow, 10, 2, 2);
};

const drawMemberCountPanel = (ctx, memberCount, x, y, width, height, position, sizes) => {
	const panelHeight = Math.floor(height * 0.7);
	const panelY = y - Math.floor(panelHeight / 2);
	
	ctx.save();
	applyShadow(ctx, 'rgba(0,0,0,0.4)', 14, 2, 2);
	drawRoundedRect(ctx, x, panelY, width, panelHeight, 8);
	const gradient = ctx.createLinearGradient(x, panelY, x, panelY + panelHeight);
	gradient.addColorStop(0, 'rgba(128, 0, 160, 0.4)');
	gradient.addColorStop(1, 'rgba(57, 0, 90, 0.4)');
	ctx.fillStyle = gradient;
	ctx.fill();
	ctx.strokeStyle = 'rgba(180, 120, 255, 0.3)';
	ctx.lineWidth = 1.5;
	ctx.stroke();
	ctx.restore();
	
	const rankColor = THEME.colors.rankColors[position - 1] || '#F6E6FF';
	const metric = Number(memberCount) || 0;
	const metricText = String(metric);
	const fontSize = sizes.memberCount.fontSize * (position === 1 ? 1.4 : 1.2);
	const maxTextWidth = width - 20;
	const dynamicFontSize = getDynamicFontSize(fontSize, metricText, maxTextWidth, ctx, sizes.memberCount.fontFamily, sizes.memberCount.fontWeight, sizes.memberCount.fontStyle);
	
	ctx.textAlign = 'center';
	ctx.fillStyle = rankColor;
	ctx.font = getFont(dynamicFontSize, sizes.memberCount.fontWeight, sizes.memberCount.fontFamily, sizes.memberCount.fontStyle);
	const prevBaseline = ctx.textBaseline;
	ctx.textBaseline = 'middle';
	applyShadow(ctx, THEME.colors.purpleShadow, 15, 3, 3);
	ctx.fillText(metricText, x + Math.floor(width / 2), y);
	clearShadow(ctx);
	ctx.textBaseline = prevBaseline || 'alphabetic';
};

export const generateMyServerCard = async (guild, position, totalGuilds, opts = {}) => {
	const sizes = Object.fromEntries(
		Object.entries(THEME.config).map(([key, value]) => [key, { ...value, ...opts[key] }])
	);
	
	const { width, height, padding, borderWidth } = sizes.card;
	const clampedWidth = clamp(width, 800, 1500);
	const clampedHeight = clamp(height, 100, 180);
	
	const canvas = createCanvas(clampedWidth + 20, clampedHeight + 20);
	const ctx = canvas.getContext('2d');
	
	applyShadow(ctx, THEME.colors.darkPurpleShadow, 20, 0, 10);
	const backgroundUrl = opts.backgroundUrl || 'https://i.pinimg.com/1200x/35/20/dd/3520dd7297d4870f95bfab029ca11439.jpg';
	await drawBackground(ctx, clampedWidth, clampedHeight, backgroundUrl);
	drawCardBorder(ctx, clampedWidth, clampedHeight, borderWidth);
	clearShadow(ctx);
	
	const centerY = Math.floor(clampedHeight / 2);
	const positions = {
		rankX: padding + 40,
		iconX: padding + 110,
		nameX: padding + 110 + sizes.icon.size - 15,
		panelX: clampedWidth - Math.max(200, Math.floor(clampedHeight * 0.8)) - padding,
		panelWidth: Math.max(200, Math.floor(clampedHeight * 0.8)),
		nameMaxWidth: clampedWidth - Math.max(200, Math.floor(clampedHeight * 0.8)) - padding - (padding + 110 + sizes.icon.size - 15) - 30
	};
	
	drawRankNumber(ctx, position, positions.rankX, centerY, sizes);
	await drawGuildIcon(ctx, guild, position, positions.iconX, centerY, sizes);
	drawGuildName(ctx, guild, position, positions.nameX, centerY, positions.nameMaxWidth, sizes);
	drawMemberCountPanel(ctx, guild?.memberCount, positions.panelX, centerY, positions.panelWidth, clampedHeight, position, sizes);
	
	return canvas.toBuffer('image/png');
};