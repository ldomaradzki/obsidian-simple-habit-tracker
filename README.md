# Simple Habit Tracker

A simple Obsidian plugin for tracking habits using interactive weekly and monthly calendar grids.

## Features

- **Weekly view** - Track habits for a specific week with a compact calendar grid
- **Monthly view** - Track habits for a full month with mini calendar widgets
- **Interactive** - Click on any day to toggle habit completion
- **Color-coded** - Each habit gets a unique color based on its name
- **Responsive** - Works on desktop, tablet, and mobile
- **Simple syntax** - Uses code blocks with a minimal format

## Screenshots

<!-- TODO: Add screenshots -->

### Weekly View
![Weekly View](screenshots/weekly.png)

### Monthly View
![Monthly View](screenshots/monthly.png)

## Usage

Create a code block with the `tracker` language identifier:

### Weekly Tracker

~~~markdown
```tracker
week: 2026-W03
---
Workout:
Reading:
Meditation:
```
~~~

### Monthly Tracker

~~~markdown
```tracker
month: 2026-01
---
Workout: 2026-01-01, 2026-01-03
Reading: 2026-01-02
Meditation:
```
~~~

### Format

- First line: `week: YYYY-Www` or `month: YYYY-MM`
- Second line: `---` (separator)
- Following lines: `Habit Name:` or `Habit Name: date1, date2, ...`
- Dates use ISO format: `YYYY-MM-DD`

Click on any day cell to add/remove that date from the habit.

## Installation

### Manual Installation

1. Download the latest release from [Releases](https://github.com/ldomaradzki/obsidian-simple-habit-tracker/releases)
2. Extract the files to your vault's plugins folder: `<vault>/.obsidian/plugins/simple-habit-tracker/`
3. Reload Obsidian
4. Enable the plugin in Settings > Community plugins

### Using BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin
2. Open BRAT settings and click "Add Beta plugin"
3. Enter: `https://github.com/ldomaradzki/obsidian-simple-habit-tracker`
4. Enable the plugin

## Development

```bash
# Install dependencies
npm install

# Build for development (watch mode)
npm run dev

# Build for production
npm run build
```

## License

MIT
