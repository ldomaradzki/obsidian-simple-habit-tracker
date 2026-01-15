export interface TrackerData {
	type: 'week' | 'month';
	period: string; // YYYY-Www or YYYY-MM
	habits: Map<string, Set<string>>; // habit name -> set of ISO dates
}

export interface ParseResult {
	data: TrackerData | null;
	error: string | null;
}

export function parseTrackerBlock(source: string): ParseResult {
	const lines = source.trim().split('\n');

	let type: 'week' | 'month' | null = null;
	let period: string | null = null;
	let inHabits = false;
	const habits = new Map<string, Set<string>>();

	for (const line of lines) {
		const trimmed = line.trim();

		if (trimmed === '---') {
			inHabits = true;
			continue;
		}

		if (!inHabits) {
			// Parse header
			const weekMatch = trimmed.match(/^week:\s*(\d{4}-W\d{2})$/i);
			if (weekMatch?.[1]) {
				type = 'week';
				period = weekMatch[1];
				continue;
			}

			const monthMatch = trimmed.match(/^month:\s*(\d{4}-\d{2})$/i);
			if (monthMatch?.[1]) {
				type = 'month';
				period = monthMatch[1];
				continue;
			}
		} else {
			// Parse habit line
			if (trimmed === '') continue;

			const colonIndex = trimmed.indexOf(':');
			if (colonIndex === -1) {
				return { data: null, error: `Invalid habit line: "${trimmed}"` };
			}

			const habitName = trimmed.substring(0, colonIndex).trim();
			const datesStr = trimmed.substring(colonIndex + 1).trim();

			const dates = new Set<string>();
			if (datesStr) {
				const dateList = datesStr.split(',').map(d => d.trim()).filter(d => d);
				for (const date of dateList) {
					if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
						dates.add(date);
					}
				}
			}

			habits.set(habitName, dates);
		}
	}

	if (!type || !period) {
		return { data: null, error: 'Missing week: or month: declaration' };
	}

	return {
		data: { type, period, habits },
		error: null
	};
}

export function serializeTrackerBlock(data: TrackerData): string {
	const lines: string[] = [];

	if (data.type === 'week') {
		lines.push(`week: ${data.period}`);
	} else {
		lines.push(`month: ${data.period}`);
	}

	lines.push('---');

	for (const [habitName, dates] of data.habits) {
		const sortedDates = Array.from(dates).sort();
		if (sortedDates.length > 0) {
			lines.push(`${habitName}: ${sortedDates.join(', ')}`);
		} else {
			lines.push(`${habitName}:`);
		}
	}

	return lines.join('\n');
}

export function getWeekDates(weekStr: string): string[] {
	// weekStr format: YYYY-Www (e.g., 2026-W03)
	const match = weekStr.match(/^(\d{4})-W(\d{2})$/);
	if (!match?.[1] || !match[2]) return [];

	const year = parseInt(match[1]);
	const week = parseInt(match[2]);

	// Find the first Monday of the year
	const jan4 = new Date(year, 0, 4); // Jan 4 is always in week 1
	const dayOfWeek = jan4.getDay() || 7; // Convert Sunday (0) to 7
	const firstMonday = new Date(jan4);
	firstMonday.setDate(jan4.getDate() - dayOfWeek + 1);

	// Calculate the Monday of the requested week
	const targetMonday = new Date(firstMonday);
	targetMonday.setDate(firstMonday.getDate() + (week - 1) * 7);

	const dates: string[] = [];
	for (let i = 0; i < 7; i++) {
		const date = new Date(targetMonday);
		date.setDate(targetMonday.getDate() + i);
		dates.push(formatDate(date));
	}

	return dates;
}

export function getMonthDates(monthStr: string): string[] {
	// monthStr format: YYYY-MM (e.g., 2026-01)
	const match = monthStr.match(/^(\d{4})-(\d{2})$/);
	if (!match?.[1] || !match[2]) return [];

	const year = parseInt(match[1]);
	const month = parseInt(match[2]) - 1;

	const dates: string[] = [];
	const daysInMonth = new Date(year, month + 1, 0).getDate();

	for (let day = 1; day <= daysInMonth; day++) {
		const date = new Date(year, month, day);
		dates.push(formatDate(date));
	}

	return dates;
}

function formatDate(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function getDayName(dateStr: string): string {
	const date = new Date(dateStr);
	return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()] ?? '';
}

export function getDayNumber(dateStr: string): number {
	return new Date(dateStr).getDate();
}
