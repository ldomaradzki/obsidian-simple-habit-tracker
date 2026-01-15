import { MarkdownPostProcessorContext, MarkdownView } from 'obsidian';
import type HabitTrackerPlugin from './main';
import {
	TrackerData,
	getWeekDates,
	getMonthDates,
	getDayName,
	getDayNumber,
	serializeTrackerBlock
} from './parser';

function getTodayISO(): string {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function getDayStatus(date: string, today: string): 'past' | 'today' | 'future' {
	if (date === today) return 'today';
	return date < today ? 'past' : 'future';
}

// Generate a muted HSL color from habit name
function getHabitColor(habitName: string): string {
	// Better hash - more sensitive to small string changes
	let hash1 = 0;
	let hash2 = 0;
	for (let i = 0; i < habitName.length; i++) {
		const char = habitName.charCodeAt(i);
		// Two different hash computations for better spread
		hash1 = ((hash1 << 7) - hash1 + char) | 0;
		hash2 = ((hash2 << 11) + hash2 ^ char) | 0;
	}

	// Combine hashes with string length for extra differentiation
	const combined = Math.abs(hash1 * 31 + hash2 * 17 + habitName.length * 1009);

	// Spread hues across the spectrum - use prime multiplier
	const hue = (combined * 137.508) % 360;

	// Very muted, calm colors - low saturation, soft lightness
	const saturation = 30 + (combined % 15); // 30-45%
	const lightness = 55 + ((combined >> 8) % 10); // 55-65%

	return `hsl(${Math.round(hue)}, ${saturation}%, ${lightness}%)`;
}

export function renderTracker(
	container: HTMLElement,
	data: TrackerData,
	ctx: MarkdownPostProcessorContext,
	plugin: HabitTrackerPlugin
): void {
	const wrapper = container.createDiv({ cls: 'habit-tracker' });

	const dates = data.type === 'week'
		? getWeekDates(data.period)
		: getMonthDates(data.period);

	if (dates.length === 0) {
		wrapper.createDiv({ cls: 'habit-tracker-error', text: 'Invalid date period' });
		return;
	}

	// Header with period name
	const header = wrapper.createDiv({ cls: 'habit-tracker-header' });
	header.createSpan({ text: formatPeriodHeader(data.type, data.period), cls: 'period-title' });

	if (data.type === 'week') {
		renderWeekView(wrapper, data, dates, container, ctx, plugin);
	} else {
		renderMonthView(wrapper, data, dates, container, ctx, plugin);
	}
}

function formatPeriodHeader(type: 'week' | 'month', period: string): string {
	if (type === 'month') {
		const [year, month] = period.split('-');
		const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
		const monthIndex = parseInt(month ?? '1') - 1;
		return `${monthNames[monthIndex]} ${year}`;
	} else {
		// Week format: 2026-W03
		const match = period.match(/^(\d{4})-W(\d{2})$/);
		if (match?.[1] && match[2]) {
			return `Week ${parseInt(match[2])}, ${match[1]}`;
		}
		return period;
	}
}

function renderWeekView(
	wrapper: HTMLElement,
	data: TrackerData,
	dates: string[],
	containerEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	plugin: HabitTrackerPlugin
): void {
	const today = getTodayISO();
	const grid = wrapper.createDiv({ cls: 'habit-calendar-grid habit-calendar-week-grid' });

	for (const [habitName, habitDates] of data.habits) {
		const habitColor = getHabitColor(habitName);
		const calendar = grid.createDiv({ cls: 'habit-calendar habit-week-card' });

		// Habit name header with color indicator
		const habitHeader = calendar.createDiv({ cls: 'habit-calendar-header' });
		const colorDot = habitHeader.createSpan({ cls: 'habit-color-dot' });
		colorDot.style.backgroundColor = habitColor;
		habitHeader.createSpan({ text: habitName, cls: 'habit-name' });

		// Days of week header
		const daysHeader = calendar.createDiv({ cls: 'calendar-days-header' });
		const dayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
		for (const dayName of dayNames) {
			daysHeader.createSpan({ text: dayName, cls: 'day-header' });
		}

		// Week row
		const weekRow = calendar.createDiv({ cls: 'calendar-week-row' });
		for (const date of dates) {
			const isChecked = habitDates.has(date);
			const dayNum = getDayNumber(date);
			const status = getDayStatus(date, today);

			const cell = weekRow.createDiv({
				cls: `calendar-day ${isChecked ? 'checked' : ''} ${status}`
			});
			cell.style.setProperty('--habit-color', habitColor);
			cell.createSpan({ text: String(dayNum), cls: 'day-num' });

			cell.addEventListener('click', () => {
				toggleDate(data, habitName, date, containerEl, ctx, plugin);
			});
		}
	}
}

function renderMonthView(
	wrapper: HTMLElement,
	data: TrackerData,
	dates: string[],
	containerEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	plugin: HabitTrackerPlugin
): void {
	const today = getTodayISO();
	const grid = wrapper.createDiv({ cls: 'habit-calendar-grid' });

	// Get calendar grid info (need to know first day of month, padding days, etc.)
	const firstDate = dates[0];
	if (!firstDate) return;

	const firstOfMonth = new Date(firstDate);
	const year = firstOfMonth.getFullYear();
	const month = firstOfMonth.getMonth();

	// Get the day of week for the 1st (0 = Sunday, we want Monday = 0)
	let firstDayOfWeek = new Date(year, month, 1).getDay();
	firstDayOfWeek = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1; // Convert Sun=0 to Mon=0

	// Get days from previous month to fill the first row
	const prevMonthDays: { date: string; dayNum: number; isOutside: boolean }[] = [];
	for (let i = firstDayOfWeek - 1; i >= 0; i--) {
		const d = new Date(year, month, -i);
		prevMonthDays.push({
			date: formatDateISO(d),
			dayNum: d.getDate(),
			isOutside: true
		});
	}

	// Current month days
	const currentMonthDays = dates.map(date => ({
		date,
		dayNum: getDayNumber(date),
		isOutside: false
	}));

	// Next month days to fill the last row
	const totalCells = prevMonthDays.length + currentMonthDays.length;
	const remainingCells = (7 - (totalCells % 7)) % 7;
	const nextMonthDays: { date: string; dayNum: number; isOutside: boolean }[] = [];
	for (let i = 1; i <= remainingCells; i++) {
		const d = new Date(year, month + 1, i);
		nextMonthDays.push({
			date: formatDateISO(d),
			dayNum: d.getDate(),
			isOutside: true
		});
	}

	const allDays = [...prevMonthDays, ...currentMonthDays, ...nextMonthDays];

	for (const [habitName, habitDates] of data.habits) {
		const habitColor = getHabitColor(habitName);
		const calendar = grid.createDiv({ cls: 'habit-calendar' });

		// Habit name header with color indicator
		const habitHeader = calendar.createDiv({ cls: 'habit-calendar-header' });
		const colorDot = habitHeader.createSpan({ cls: 'habit-color-dot' });
		colorDot.style.backgroundColor = habitColor;
		habitHeader.createSpan({ text: habitName, cls: 'habit-name' });

		// Days of week header
		const daysHeader = calendar.createDiv({ cls: 'calendar-days-header' });
		const dayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
		for (const dayName of dayNames) {
			daysHeader.createSpan({ text: dayName, cls: 'day-header' });
		}

		// Calendar grid
		const calendarGrid = calendar.createDiv({ cls: 'calendar-grid' });

		for (const day of allDays) {
			const isChecked = habitDates.has(day.date);
			const status = getDayStatus(day.date, today);

			const cell = calendarGrid.createDiv({
				cls: `calendar-day ${isChecked ? 'checked' : ''} ${day.isOutside ? 'outside' : ''} ${status}`
			});
			cell.style.setProperty('--habit-color', habitColor);
			cell.createSpan({ text: String(day.dayNum), cls: 'day-num' });

			if (!day.isOutside) {
				cell.addEventListener('click', () => {
					toggleDate(data, habitName, day.date, containerEl, ctx, plugin);
				});
			}
		}
	}
}

function formatDateISO(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

async function toggleDate(
	data: TrackerData,
	habitName: string,
	date: string,
	containerEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	plugin: HabitTrackerPlugin
): Promise<void> {
	const habitDates = data.habits.get(habitName);
	if (!habitDates) return;

	// Toggle the date
	if (habitDates.has(date)) {
		habitDates.delete(date);
	} else {
		habitDates.add(date);
	}

	// Generate new content
	const newContent = serializeTrackerBlock(data);

	// Find and update the source file
	const filePath = ctx.sourcePath;
	const file = plugin.app.vault.getAbstractFileByPath(filePath);
	if (!file || !('extension' in file)) return;

	// Save scroll position before modification
	const scrollContainer = containerEl.closest('.markdown-preview-view, .markdown-reading-view, .cm-scroller');
	const scrollTop = scrollContainer?.scrollTop ?? 0;

	const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
	if (!view || view.file?.path !== filePath) {
		// File not currently open in editor, modify via vault API
		await updateFileContent(plugin, filePath, containerEl, ctx, newContent);
	} else {
		// File is open, use editor for better UX
		await updateEditorContent(view, containerEl, ctx, newContent);
	}

	// Restore scroll position after a short delay (allow re-render)
	if (scrollContainer) {
		requestAnimationFrame(() => {
			scrollContainer.scrollTop = scrollTop;
		});
	}
}

async function updateFileContent(
	plugin: HabitTrackerPlugin,
	filePath: string,
	containerEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	newContent: string
): Promise<void> {
	const file = plugin.app.vault.getAbstractFileByPath(filePath);
	if (!file || !('extension' in file)) return;

	const fileContent = await plugin.app.vault.read(file as any);
	const sectionInfo = ctx.getSectionInfo(containerEl);

	if (!sectionInfo) return;

	const lines = fileContent.split('\n');
	const startLine = sectionInfo.lineStart;
	const endLine = sectionInfo.lineEnd;

	// Replace the code block content (keeping the ``` markers)
	const beforeBlock = lines.slice(0, startLine + 1).join('\n'); // includes ```tracker
	const afterBlock = lines.slice(endLine).join('\n'); // includes closing ```

	const updatedContent = beforeBlock + '\n' + newContent + '\n' + afterBlock;
	await plugin.app.vault.modify(file as any, updatedContent);
}

async function updateEditorContent(
	view: MarkdownView,
	containerEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	newContent: string
): Promise<void> {
	const editor = view.editor;
	const sectionInfo = ctx.getSectionInfo(containerEl);

	if (!sectionInfo) return;

	const startLine = sectionInfo.lineStart + 1; // Skip ```tracker line
	const endLine = sectionInfo.lineEnd - 1; // Skip closing ``` line

	const startPos = { line: startLine, ch: 0 };
	const endPos = { line: endLine, ch: editor.getLine(endLine).length };

	editor.replaceRange(newContent, startPos, endPos);
}

export function renderError(container: HTMLElement, error: string): void {
	const wrapper = container.createDiv({ cls: 'habit-tracker habit-tracker-error' });
	wrapper.createDiv({ text: `Error: ${error}`, cls: 'error-message' });
}
