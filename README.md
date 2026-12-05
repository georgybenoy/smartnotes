# Smart Notes Pro

A responsive glassmorphism notes app built with HTML, CSS and vanilla JavaScript for the μLearn Smart Notes Pro challenge.

## Run locally
1. Download and extract the project.
2. Open `index.html` in a modern browser.
3. No build tools, backend, or API key are required.

## Features
- Create, edit, delete and pin notes.
- Browser persistence with `localStorage`.
- Case-insensitive live search across titles, content, summaries and tags.
- Matching search terms are highlighted.
- Sort newest-first or oldest-first; pinned notes always stay above unpinned notes.
- Category filters: Work, Personal, Ideas and Study.
- Mock smart insights: short summaries, keyword tags and mood labels.
- Light and dark themes, with theme preference saved locally.
- Basic Markdown rendering: headings, bold, italic, inline code and bullet lines.
- Export all notes as JSON or TXT.
- Responsive glassmorphism layout.

## Smart insights
The app uses a local mock-AI implementation in `script.js`. It creates a short extractive summary, chooses up to three frequent topic words as tags, and detects a mood using small keyword lists. It does not send note content to an AI service or to a server.

## Data and privacy
Notes and theme preference are stored in the current browser's `localStorage`. Clearing browser site data can remove notes. Use Export as JSON to make a backup. Notes do not automatically sync between browsers or devices.

## Files
- `index.html` — app structure
- `style.css` — glassmorphism design and responsive styles
- `script.js` — notes CRUD, search, highlighting, insights, filters, sorting, theme and exports

## Suggested VibeCoding prompts for your Medium post
1. "Create a responsive notes app dashboard using HTML, CSS and JavaScript with a modern glassmorphism visual style, translucent cards, gradient ambient backgrounds, a sidebar, search bar and note grid."
2. "Add a note creation and editing modal, delete controls, pinning, category labels, and save all notes in browser localStorage."
3. "Add a responsive light and dark theme toggle and persist the selected theme in localStorage."

## Features coded manually
- Case-insensitive live search and search-result highlighting.
- Mock AI summaries, keyword tags and mood detection.
- Pinned-first sorting and newest/oldest ordering.
- Category filtering.
- Basic Markdown rendering.
- JSON and TXT export.

## Suggested submission
Hosted project: add your deployed URL here  
GitHub repository: add your repository URL here  
Medium post: add your article URL here  

Hashtag: `#cl-web-smartnotes`
