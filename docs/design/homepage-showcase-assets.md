# Homepage application showcase assets

The homepage uses optimized static screenshots rather than embedding live applications. This keeps the marketing page lightweight and prevents promotional previews from initializing application-specific runtimes.

## Regenerate screenshots

Start the local Lycium web app, then run from `apps/lycium-web`:

```sh
node scripts/capture-home-showcase.mjs
```

Set `LYCIUM_HOME_CAPTURE_ORIGIN` when the local app is served from another origin or base path. The script opens the real application routes in a desktop Chromium browser using light theme, captures only each tool's main content (not the global navigation), and generates responsive 640px and 1200px WebP variants. It also updates `src/components/LearnerPages/homeShowcaseAssets.json`, which provides dimensions, alternative text, labels, and routes to the homepage.

## Current selection

- **Orvane:** a populated graph with a quadratic and trigonometric function.
- **Pomodoro:** a configured focus timer.
- **Molecule Studio:** a water molecule with its chemical details.

These are static captures of current application output. They are not mockups and should only be regenerated from representative, non-personal examples. Flashcards, Planner, and Speech Studio are intentionally omitted until their default states are strong enough for public promotion.

When reviewing changes, check that the screenshots still accurately represent the applications, remain legible at their rendered size, and do not include user data or unnecessary navigation chrome.
