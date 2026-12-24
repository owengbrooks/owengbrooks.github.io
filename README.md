# owengbrooks.github.io

Personal academic website, built with [Astro](https://astro.build). React is used for the two interactive figures.

## Edit

| To change | Edit |
| --- | --- |
| Bio, experience, contact, papers, abstract | `src/data/site.ts` |
| CV page | `src/data/cv.ts` |
| PDFs (CV, résumé, slides) | replace the file in `public/`, same name |
| Records on the Misc page | `src/data/records.json`: artist, title, year, rating out of 5, genre (from Discogs) |
| Figure data | `src/data/schedule.json`, `src/data/aggregate.json` |
| Colours, fonts, spacing | `src/styles/global.css` |

`index.md`, `research.md`, `cv.md`, `llms.txt` and `sitemap.xml` are generated from the same data at build time.

## Commands

```
npm install       # first time
npm run dev       # preview at http://localhost:4321
npm run check     # type-check
npm run build     # build into dist/
npm run og        # redraw the share image, public/og.png
```

Pushing to `main` builds and publishes the site (`.github/workflows/deploy.yml`). The repository's Pages source must be set to "GitHub Actions".

## Figure data

Both figures were recovered from the vector charts in the December 2026 slides (`public/owenbrooks_mckinley_slides.pdf`).

- `schedule.json`: one row per tariff line. `a` is the 1883 rate and `b` the 1890 rate, in percent. `w` is the line's imports relative to the largest line, read from the circle's area, so it is approximate. `name` is optional; only the four lines labelled in the slides have one.
- `aggregate.json`: duties collected as a percentage of import value, by fiscal year.

The 1890 sugar lines at the top of the research page are `public/sugar-1890-*.webp`: a library scan, straightened and stored as ink on a transparent ground so it follows the light and dark colours. No type was redrawn.
