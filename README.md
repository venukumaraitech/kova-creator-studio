# Kova Studio

*(Working name. To rename, change `src/lib/brand.ts` and `productName` / `appId` in `package.json`.)*

A desktop studio for content creators. It takes a post from idea to posted, helps you film it, and learns from what performs. The AI writes in **your** voice at every step.

![Today](docs/screenshots/today.png)

Meet **Kovi**, the studio buddy: a soft little robot with a glowing screen face that blinks, glances toward your cursor, and celebrates your wins.

## The creator workflow

| Step | What Kova does |
|---|---|
| **Capture** | `Ctrl/⌘ + Shift + Space` opens a capture bar **from any app**, so you can save a post idea or a hook the moment you see it. There's also `Ctrl/⌘ K` and the quick-add bar on Today. |
| **Ideas** | **Idea Lab** suggests 10 angles from your niche, a chosen **content pillar**, and what you've already posted. |
| **Research** | Searches the web, reads the pages, and writes a brief with **numbered citations** and source links. Paste your own links to have them read first. With no sources, every claim is marked *(verify)*. |
| **Hook** | 10 AI hooks in your voice with spoken length, **24 proven hook formulas** (these work without AI), and your **swipe file**. Star any hook to save it. |
| **Script** | Sized to the format, with a choice of storytelling structures (Problem → Solve, Story → Lesson, Myth → Truth…). Live word count and speaking time, one-click refinements, free-text edits, and **version history**. |
| **Shoot plan** | A shot list, the B-roll to capture and the on-screen text in order, with setup and edit notes. It's a tickable checklist you can keep open while filming. |
| **Teleprompter** | Full-screen with a 3-2-1 countdown, speed and size controls, a mirror mode and a reading guide line. **Record session** runs every finished script back-to-back. |
| **Captions** | Instagram, YouTube, LinkedIn, X and TikTok, each following that platform's rules, with character and hashtag counts. |
| **Title & thumbnail** | 6 pairs with visual thumbnail previews, editable in place. |
| **Repurpose** | Clips, a LinkedIn post, an X thread, a carousel and a poll. Each clip can become **its own post** in one click. |
| **Schedule** | **Plan my week** spreads your unscheduled posts over the coming week at your usual posting time. A rolling Upcoming calendar with drag-to-reschedule, a pre-flight checklist, and **spoken reminders** ("Venu, tomorrow's reel is ready.") plus system notifications. |
| **Results** | **Drop in a screenshot** of the post's insights (Instagram, YouTube Studio, TikTok, LinkedIn) and Kova reads the numbers for you to confirm. On the Insights page you can drop several screenshots at once; each is matched to its post. You can also type the numbers. Then see the engagement rate. Your **best posts are fed back into every future prompt**, so drafts get closer to what works for you. |

Also included:
- **Ask Kova**: a chat on every post that knows its research, hook, script and captions.
- **Insights**: totals, a 12-week consistency chart against your weekly goal, average views by format and by pillar, top posts, and an AI **strategist** that tells you what to double down on.
- **Swipe file**: hooks, inspiration (with links), reusable captions and CTAs, an idea dump, plus a hook formula and script structure reference.
- **Content pillars** with a balance view on Today and filters on the board.
- **Pipeline** board (Ideas → Research → Script → Ready → Posted) with drag and drop, right-click actions and auto-tidy.
- Dark, light or system theme. Full keyboard control (press `?` for the shortcuts list).
- Everything stays **local**. API keys are encrypted by the OS. A daily automatic backup is kept for 14 days, and you can export or restore a backup.

| | |
|---|---|
| ![Focus mode](docs/screenshots/focus-mode.png) | ![Compare writers](docs/screenshots/compare.png) |
| ![Your AI team](docs/screenshots/ai-team.png) | ![Language & style](docs/screenshots/language-style.png) |
| ![Pipeline](docs/screenshots/pipeline.png) | ![Night theme](docs/screenshots/today-night.png) |
| ![Insights](docs/screenshots/insights.png) | ![Swipe file](docs/screenshots/swipe-file.png) |

## AI setup (free, NVIDIA)

Kova runs on NVIDIA's free hosted models. It loads the **live list of models your key can use**. Then it gives each job its own model:

| Job | What it does | Auto picks (in order, if available) |
|---|---|---|
| ✍️ Writer | Ideas, hooks, scripts, captions, titles | Kimi K2 → DeepSeek V3 → GLM-4.x → Qwen3 → Llama |
| 🔎 Researcher | Research briefs, shoot plans, strategy | DeepSeek → GPT-OSS 120B → Qwen3 → Kimi K2 |
| 💬 Sidekick | Ask Kova chat | Llama 4 Maverick / Scout → smaller fast models |
| 👀 Eyes | Reads insight screenshots | Llama 4, Qwen-VL, Gemma 3, Llama 3.2 Vision |

If a model isn't available on your account, Auto silently uses the next one. You can pin any model and set its creativity in **Settings → Your AI team**. **Compare** in the Hook step shows two writers side by side.

### Setup

1. Sign in at **build.nvidia.com**.
2. Open any model and click **Get API Key** (`nvapi-…`).
3. Paste the key during onboarding or in **Settings → AI**, then click **Test**.

Any OpenAI-compatible endpoint also works, for example a local Ollama at `http://localhost:11434/v1` with no key (**Settings → AI → Advanced**).

Screenshot reading uses an NVIDIA vision model (Llama 3.2 Vision by default) with the same key. You can change it in **Settings → AI → Advanced**.

Web research uses free DuckDuckGo results by default. For more reliable search, add a **Tavily** key in Settings (the free tier has 1,000 searches a month).

## Run it

Requires Node.js 20+.

```bash
npm install
npm run dev        # hot-reload development
npm start          # production build, run locally
```

## Releases & automatic updates

Download the latest installers from **[Releases](https://github.com/venukumaraitech/kova-creator-studio/releases/latest)**.

To ship an update:
1. Bump `version` in `package.json` (e.g. `0.5.1`) and add a `## [0.5.1]` section to `CHANGELOG.md`.
2. Commit and push to `main`.
3. GitHub Actions sees the new version, builds Windows, Mac and Linux, and publishes Release `v0.5.1` with your changelog as the notes. Pushes that don't change the version don't release anything.

Installed apps check for updates at startup and every 4 hours. Windows and Linux download in the background and show **Restart to update**. Mac apps show **New version available** with a download link, because Apple only allows self-updating for signed apps.

## Build installers

```bash
npm run dist:win   # Windows .exe  (run on Windows)
npm run dist:mac   # macOS .dmg   (run on a Mac)
npm run dist:linux # Linux .AppImage
```

Or push to GitHub and run **Actions → Build installers** to get all three. The installers are unsigned, so Windows SmartScreen and macOS Gatekeeper will warn on first launch. Code signing can be added later.

## Project layout

```
electron/main.cjs        window, storage, encrypted keys, AI streaming, web research,
                         notifications, quick-capture window, window state
electron/preload.cjs     the safe bridge the UI talks to (window.kova)
src/lib/prompts.ts       every AI prompt + tolerant output parsers — tune quality here
src/lib/formulas.ts      hook formulas and script structures
src/lib/next.ts          steps and "next best action" logic
src/views/               Today, Pipeline, Idea Lab, Calendar, Swipe file, Insights,
                         Studio (the 8 steps + chat), Profile, Settings, Onboarding
src/styles.css           the design system (dark + light tokens)
```
