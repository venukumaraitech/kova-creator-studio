# Kova Studio

*(Working name. Change it in `src/lib/brand.ts`, plus `productName` and `appId` in `package.json`.)*

A desktop workspace for content creators that takes a post from idea to posted, with AI help at every step that sounds like **you**.

## What it does

| Step | In the app |
|---|---|
| **Ideas** | Capture an idea in one line from anywhere (`Ctrl/⌘ K`). **Idea Lab** suggests 10 angles from your niche and what you've already posted. |
| **Research** | Searches the web, reads the pages and writes a short brief with **numbered citations** and source links. Paste your own links to read them first. With no sources, every claim is marked *(verify)*. |
| **Hook** | 10 hooks in your voice with spoken length. Pick one, or write or mix your own. |
| **Script** | Sized to the format (30s Reel ≈ 75 words … 10-min video ≈ 1,400). Live word count and speaking time. One-click refinements ("punchier", "shorter", "add a story"), free-text edits, **Undo AI change**, and a full-screen **teleprompter** for recording. |
| **Captions** | Instagram, YouTube, LinkedIn, X and TikTok, each following that platform's rules, with character limits. |
| **Title & thumbnail** | 6 title and thumbnail-text pairs with visual previews. |
| **Repurpose** | One script becomes 5 clips, a LinkedIn post, an X thread, a carousel and a poll. |
| **Schedule** | Calendar with drag-to-reschedule, a pre-flight checklist, and **spoken reminders** ("Venu, tomorrow's reel is ready.") plus system notifications. |

Also included:
- **Today** dashboard: a weekly goal ring, a posting streak, and the single next action for each post.
- **Pipeline** board: Ideas → Research → Script → Ready → Posted, with drag and drop and auto-tidy.
- **Creator profile**: your tone, audience, words to use and avoid, and up to 3 past scripts. A *voice match* meter shows how well the AI knows you.
- Everything is stored **locally**. API keys are encrypted by the OS keychain (`safeStorage`). A daily automatic backup is kept for 14 days, and you can export or restore a backup.
- Export any post as Markdown.

## AI

By default the app uses NVIDIA's free hosted models (`https://integrate.api.nvidia.com/v1`):

1. Sign in at **build.nvidia.com** (free).
2. Open a model and click **Get API Key** (`nvapi-…`).
3. Paste the key in onboarding or **Settings → AI**.

Any OpenAI-compatible endpoint works. For example, a local Ollama at `http://localhost:11434/v1` needs no key (**Settings → AI → Advanced**).

Web research uses free DuckDuckGo results by default. For more reliable search, add a **Tavily** key in Settings (the free tier has 1,000 searches a month).

## Run it

Requires Node.js 20+.

```bash
npm install
npm run dev        # hot-reload development
npm start          # production build, run locally
```

## Build installers

```bash
npm run dist:win   # Windows .exe (run on Windows)
npm run dist:mac   # macOS .dmg  (run on a Mac)
npm run dist:linux # Linux .AppImage
```

Output goes to `release/`. Or push to GitHub and run the **Build installers** workflow (Actions tab) to get all three.

Installers are unsigned, so Windows SmartScreen and macOS Gatekeeper will warn on first launch ("More info → Run anyway" or right-click → Open). Code signing needs paid certificates and can be added later.

## Project layout

```
electron/main.cjs      window, local storage, encrypted keys, AI streaming, web research, notifications
electron/preload.cjs   the safe bridge the UI talks to (window.kova)
src/lib/prompts.ts     every AI prompt — tune quality here
src/lib/next.ts        "next best action" logic
src/views/             Today, Pipeline, Idea Lab, Studio (the 7 steps), Calendar, Profile, Settings, Onboarding
src/styles.css         the whole design system
```
