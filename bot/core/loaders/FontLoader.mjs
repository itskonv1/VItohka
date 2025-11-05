import { GlobalFonts } from "@napi-rs/canvas";
import path from 'node:path';
import fs from 'node:fs';

const loaded = new Set();
const registeredFamilies = new Set();

function registerFontOnce(filePath, family, weight = '400', style = 'normal') {
	const key = `${family}-${weight}-${style}`;
	if (loaded.has(key)) return;
	if (fs.existsSync(filePath)) {
		GlobalFonts.registerFromPath(filePath, family);
		loaded.add(key);
		registeredFamilies.add(family);
	}
}

function parseWeightFromFilename(filename) {
	const lower = filename.toLowerCase();
	if (lower.includes('black')) return '900';
	if (lower.includes('extrabold') || lower.includes('ultrabold')) return '800';
	if (lower.includes('bold')) return '700';
	if (lower.includes('semibold') || lower.includes('demibold')) return '600';
	if (lower.includes('medium')) return '500';
	if (lower.includes('light')) return '300';
	if (lower.includes('extralight') || lower.includes('ultralight')) return '200';
	if (lower.includes('thin') || lower.includes('hairline')) return '100';
	return '400';
}

function parseStyleFromFilename(filename) {
	const lower = filename.toLowerCase();
	return lower.includes('italic') ? 'italic' : 'normal';
}

function inferFamilyFromFilename(filename) {
	const base = filename.replace(/\.(ttf|otf)$/i, '');
	const family = base
		.replace(/-?(black|extrabold|ultrabold|bold|semibold|demibold|medium|regular|light|extralight|ultralight|thin|hairline|italic)/ig, '')
		.replace(/[_-]+$/g, '')
		.replace(/[_-]/g, ' ')
		.trim();
	
	return family || 'CustomFont';
}

export function getPrimaryFontFamily() {
	if (registeredFamilies.size > 0) return Array.from(registeredFamilies.values())[0];
	return 'CustomFont';
}

export function ensureFonts() {
	const base = path.join(process.cwd(), 'bot', 'theme', 'fonts');
	if (!fs.existsSync(base)) return;
	const files = fs.readdirSync(base).filter(f => /\.(ttf|otf)$/i.test(f));
	for (const file of files) {
		const filePath = path.join(base, file);
		const family = inferFamilyFromFilename(file);
		const weight = parseWeightFromFilename(file);
		const style = parseStyleFromFilename(file);
		registerFontOnce(filePath, family, weight, style);
	}
}

export function getFont(size = 20, weight = '400', family = null, style = 'normal') {
	ensureFonts();
	const resolvedFamily = family || getPrimaryFontFamily();
	const fontWeight = String(weight);
	const fontStyle = style === 'italic' ? 'italic ' : '';
	
	if (!registeredFamilies.has(resolvedFamily)) {
		console.warn(`Font family '${resolvedFamily}' not registered. Using fallback.`);
		return `${fontStyle}${fontWeight} ${size}px Arial`;
	}
	
	return `${fontStyle}${fontWeight} ${size}px ${resolvedFamily}`;
}

export function getRegisteredFamilies() {
	ensureFonts();
	return Array.from(registeredFamilies.values());
}
export default { ensureFonts, getFont, getRegisteredFamilies, getPrimaryFontFamily };

