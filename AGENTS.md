# AGENTS.md

## Project
Owen Brooks's personal academic website: an economics undergraduate working on trade and economic history. Readers are economists, admissions committees and hiring managers. It should look like the work of a careful designer, not a template. Astro 7 builds static pages; React is used only for the two interactive figures. Live site: GitHub Pages.

## Commands
- Dev server: `npm run dev`
- Check one area (builds the site, type-checks, then asserts): `node checks/check.mjs <schedule|aggregate|home|research|cv|text|social>`
- Dependencies are already installed in a parent folder's `node_modules`. Never run `npm install`.

## Design
- Tokens and shared classes are in `src/styles/global.css` (`.wrap`, `.section`, `.button`, `.num`, `.visually-hidden`). Use the CSS variables for every colour, font and step of type. No new colours, no hex values in components.
- Besley (`--display`), a Clarendon like those in American print of the 1890s, is for the name and headings only. Public Sans (`--sans`) is for everything else. Dates and numbers get `.num`.
- The page reads like a well-set statistical table: hairline rules, a left margin column for headings, generous white space, left-aligned text. The tariff figure is the one loud thing on the site; everything else stays quiet.
- Not allowed: cards, shadows, gradients, rounded boxes, pills, icons or emoji as decoration, all-caps letter-spaced labels above headings, numbered section labels, centred text, scroll-triggered fade-ins, hover lifts.
- Works from 320px to 1600px with no horizontal page scroll. Light and dark both come free from the tokens.
- Touch targets at least 44px (24px for links inside running text). Visible focus. Respect `prefers-reduced-motion`.

## Text
- The words are Owen's. Never write, reword, summarise or add prose. Everything visible comes from `src/data`. Only plain interface labels (button names, table headers, axis labels) may be added, and the briefs give those.

## Code
- Astro components use scoped `<style>`. React components import a CSS file next to them, with class names prefixed by the component (`ts-`, `at-`).
- Small and direct. No new dependencies, no helper layers for one use, comments only where the reason isn't obvious.

## Working in parallel
- You are one of several agents working at the same time. Change only the files your task names.
- Do not commit, push, merge or switch branches.
- Do not ask questions. Make the most reasonable choice and note it in your final message.
- Run your task's check before you finish, and fix what it reports. If the sandbox stops the check from running, say so.
