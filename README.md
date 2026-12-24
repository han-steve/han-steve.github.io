# hansteve.com

Steve Han’s personal site. SvelteKit pre-renders the portfolio, CV and project pages as static HTML.

```sh
npm ci
npm run dev
```

Use Node.js 22. To check types and build the public site:

```sh
npm run check
npm run build
```

GitHub Actions builds `build/` and deploys it to GitHub Pages from `main`. The build uses `https://hansteve.com` for canonical URLs. The public build excludes writing drafts.

The scooter page has a small balancing demo (`src/lib/components/ScooterBalance.svelte`, model in `src/lib/scooter.ts`). `src/lib/scooter-policy.json` holds a small network trained for that demo, not the project's own controller. Only pages that list or open the scooter project download it.

Project tiles use square crops in `static/assets/projects/icons`. Once a project is in view, its cover is fetched ahead so the project opens at once; Data Saver turns that off.

Two scripts regenerate checked-in files after `npm ci`:

- `node scripts/social-cards.mjs` redraws the link previews.
- `node scripts/train-scooter.mjs` retrains the demo's network.
