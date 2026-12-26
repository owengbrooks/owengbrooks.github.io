# owengbrooks.github.io

Personal academic website, built with [Astro](https://astro.build). React is used for the two interactive figures.

## Edit

| To change | Edit |
| --- | --- |
| Bio, experience, contact, papers, abstract | `src/data/site.ts` |
| CV page | `src/data/cv.ts` |
| PDFs (CV, résumé, slides) | replace the file in `public/`, same name |
| Records on the Misc page | `src/data/records.json`: artist, title, year, rating out of 5, genre (from Discogs) |
| Figure data | `src/data/schedule.json`, `src/data/aggregate.json`, `src/data/welfare.json`, `src/data/trade-1890.json` |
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

- `schedule.json`: one row per tariff line, largest imports first. `a` and `b` are duties paid as a percentage of import value in fiscal 1890 (1883 tariff) and fiscal 1892 (1890 tariff). `m` is 1889–90 imports in millions of dollars, 0 when under $50,000. `group` is a key of `figures.schedule.groups` in `site.ts`. `law` is optional: the duty under each tariff, for lines where one rate covers most of the imports.
- `aggregate.json`: duties collected as a percentage of import value, by fiscal year. Recovered from the vector chart in the December 2026 slides (`public/owenbrooks_mckinley_slides.pdf`).
- `welfare.json`: model results behind the December 2026 slides, for the whole Act (`act`), the sugar clause (`sugar`) and every other line (`rest`), at trade elasticities from `first` in steps of `step`. Each entry splits the welfare change, in percent: `returned` is real labor income, tariff revenue, trade balance; `kept` is real labor income, other income.
- `trade-1890.json`: U.S. imports (`i`) and domestic exports (`e`) by place in fiscal 1890, in millions of dollars rounded to $0.1M. `gi` and `ge` split them by good, keyed by position in `goods`. `through` splits them by customs district, keyed by position in `places` and then in `ports`, leaving out entries under $0.05M; `states` holds the sums by state. `nodes` are points on schematic sea routes, and `ashore` and `via` continue them from the American coast to the ports. Map positions are already projected (Equal Earth, centred on 87° W). Borders are for 1 January 1890, from [CShapes 2.0](https://icr.ethz.ch/data/cshapes/) (CC BY-NC-SA 4.0), simplified. Each piece of `land` and `borders` is its bounding box and its path; coastlines are from Natural Earth, and `stateShapes` and `stateLines` from the Census Bureau's 2020 cartographic boundary file. `trade-1890-fine.json` holds the same coastlines and borders in more detail and loads on the first zoom.

The 1890 sugar lines at the top of the research page are `public/sugar-1890-*.webp`: a library scan, straightened and stored as ink on a transparent ground so it follows the light and dark colours. No type was redrawn.
