# Changelog

Bumping the version in package.json on main builds and publishes a release on the Releases page. Installed copies of Kova Studio pick it up automatically.

## [0.6.0]

**Meet Kovi, plus a whole new look.**

- **Kovi, your studio buddy.** A soft little robot with a glowing screen face. Kovi breathes, blinks, glances toward your cursor, and hops when you click it. Its screen shows how it feels: ^^ happy, ★★ celebrating, — — sleepy. Kovi greets you on Today, keeps you company in Focus mode, and cheers when a post goes live.
- **Soft Clay design.** Puffy rounded cards, pastel tints, squishy buttons, and a friendlier type. Two themes: **Pop** (light) and **Night** (dark).
- **Hyper focus.**
  - Today now leads with **"Your one thing right now"**: the single most important next step.
  - **Focus mode** is a full-screen, distraction-free writing space with a 15, 25 or 45-minute timer, a length meter, and Kovi cheering you on.
- **Your AI team, on NVIDIA's free models.**
  - Kova loads the **live list of models your NVIDIA key can actually use**, so you'll never pick one that doesn't exist.
  - Each job has its own model and creativity: **Writer**, **Researcher**, **Sidekick** and **Eyes**.
  - **Auto** picks the best one (Kimi K2 and DeepSeek first for writing) and quietly skips any model that fails on your account.
- **Compare writers.** Write hooks with two models side by side, then make the winner your Writer in one click.
- **Language presets.** **Tenglish**, **Hinglish** and **Tanglish** (Roman script, code-mixed the way creators actually talk), plus any other language.
- **House rules.** Choose how many emojis and how bold Kova should be (Safe, Bold or Spicy 🌶️), and write rules the AI must always follow.
- **New app icon** featuring Kovi.
- **Dark mode is now Night;** the new light theme is called Pop and is the default.

## [0.5.0]

**First public release.**

- **Automatic updates.** Kova checks for new versions at startup and every few hours. On Windows and Linux it downloads in the background and asks you to restart; on Mac it tells you a new version is out with a download link.
- **Screenshot import.** Drop a screenshot of a post's insights (Instagram, YouTube Studio, TikTok, LinkedIn) and Kova reads the numbers. Import many at once from Insights; each is matched to its post.
- **The full creator workflow:** Idea Lab, cited research, hooks (AI, 24 formulas, your swipe file), scripts with version history, shoot plans, teleprompter and record sessions, captions for every platform, titles and thumbnails, repurposing, calendar with Plan my week, and results.
- **Insights:** consistency against your weekly goal, views by format and pillar, top posts, and an AI strategist.
- **Swipe file, content pillars, Ask Kova chat, quick capture from any app (Ctrl/⌘ + Shift + Space), dark and light themes.**

### Installing
- **Windows:** run `Kova-Studio-Setup-0.5.0.exe`. If SmartScreen warns, click **More info → Run anyway** (the app isn't code-signed yet).
- **Mac:** open the `.dmg` (`arm64` for Apple Silicon, `x64` for Intel) and drag Kova to Applications. The first time, right-click the app → **Open**. If macOS says it's damaged, run `xattr -cr "/Applications/Kova Studio.app"` in Terminal.
- **Linux:** make the `.AppImage` executable and run it.
