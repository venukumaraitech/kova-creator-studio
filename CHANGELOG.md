# Changelog

Bumping the version in package.json on main builds and publishes a release on the Releases page. Installed copies of Kova Studio pick it up automatically.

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
