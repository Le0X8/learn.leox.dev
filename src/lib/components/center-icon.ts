import type { Attachment } from 'svelte/attachments';

/**
 * Many Lucide icons are up to a pixel off the center of their square, which shows inside a circle.
 * Moves the visible area, so that the drawing itself is centered.
 */
export const centerIcon: Attachment<SVGSVGElement> = (svg) => {
	const { x, y, width, height } = svg.getBBox();
	// Nothing is drawn while it is hidden.
	if (!width || !height) return;
	svg.setAttribute('viewBox', `${x + width / 2 - 12} ${y + height / 2 - 12} 24 24`);
};
