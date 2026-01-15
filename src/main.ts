import { Plugin } from 'obsidian';
import { parseTrackerBlock } from './parser';
import { renderTracker, renderError } from './renderer';

export default class HabitTrackerPlugin extends Plugin {
	async onload() {
		this.registerMarkdownCodeBlockProcessor('tracker', (source, el, ctx) => {
			const result = parseTrackerBlock(source);

			if (result.error || !result.data) {
				renderError(el, result.error ?? 'Unknown error');
				return;
			}

			renderTracker(el, result.data, ctx, this);
		});
	}

	onunload() {
		// Cleanup if needed
	}
}
