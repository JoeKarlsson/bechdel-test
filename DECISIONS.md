# Decisions

Joe's standing verdicts for this site, one per line, dated. Read before changing pages or copy; add each new verdict the moment Joe gives it.

- 2026-11-06: One branch: main. No develop branch.
- 2026-11-06: The homepage is where you browse every analyzed film.
- 2026-11-06: A film page leads with the verdict, labeled plainly as the Bechdel score.
- 2026-11-07: No "AI analysis" language on the site. Keep the data and findings; just say what was found.
- 2026-11-08: Year-by-year charts start at the earliest film in the data, not 1980.
- 2026-11-12: Page vs screen (film exhibit, Numbers, About) shows charts and marked-up lines, not paragraphs. Copy is short and humanized; long or lopsided text lists (the 170 films that change verdict) fold away behind a few examples.
- 2026-11-12: METHODS.md says plainly that AI annotators labelled the page vs screen check sample. The site pages link to it without naming AI.
- 2026-11-12: On Numbers, films whose verdict changes on screen stay pink, not tangerine: pink suits a feminist site.
- 2026-11-18: No Review/rating stars in film structured data: a 0-3 Bechdel score would show in search results as a quality rating.
- 2026-11-18: Hub pages for genre, decade and director, linked from film pages and Numbers.
- 2026-11-19: Poster bloom (posters grow out from the middle, FoldOut Gallery style) goes on the 404 page and the genre, decade and director hub headers. Not on Numbers for now. No pink edges on the posters.
- 2026-11-19: Hub page leads put their numbers in pink (the film counts and both percentages).
- 2026-11-22: A film whose script's title page says it's a first or early draft shows an "Early draft" tag under the verdict, in the "Not rated" tag style, with the draft's date when the title page has one (option B).
- 2026-11-23: Hosting stays on GitHub Pages for now. Moving to Cloudflare's free Workers plan (fixes 10-minute asset caching, adds headers, lifts the 1 GB limit) was looked at and put off; the other 20 Pages sites would follow it if it ever happens.
- 2026-12-02: The homepage gets a "How we check a film" section under the shelf (option B): three paper cards (the script, the three rules, page vs screen) and links to Numbers, About and the case study, so Bing stops flagging it as thin. The shelf stays right under the question. Picked over two more sentences in the intro (A).
- 2026-11-23: The site is named Bechdel Script Test (chosen over Does it pass?, Bechdel Shelf, Bechdel Check, Bechdel Scripts and others: Joe wants "Bechdel" in it and the name to say what the site does). The bechdel.io domain is being let go; the site lives at bechdel.joekarlsson.com.
- 2026-12-02: Deploys don't wait on the outside-link check: it runs weekly in its own workflow. Lighthouse runs as two parallel jobs so a deploy takes minutes, not 11.
- 2026-12-03: A different verdict on screen is shown as a flag, not a finding: "Flagged" in the "Not rated" tag style on film pages, "flagged" on Numbers and the homepage with "checks suggest about a third hold up". The Numbers poster rows show only flags bechdeltest.com readers back up (Joe: "fix everything" from the dataviz review).
- 2026-12-03: Year charts still start at the earliest film; years with under ten films get no dot, the five-year line is dashed where its five years hold under 50 films and breaks under ten. Picked over pooling 1928-52 into one point.
- 2026-12-03: Joe doesn't like the Numbers page: too much text. "How far to trust these" is accurate but not friendly, so it moves out of the way; the year-by-year charts are the hero graphs and must be big, not tiny behind a paragraph; "How far films get" shouldn't be swallowed up. The page should be visual and interesting.
- 2026-12-03: Numbers redesign: option A. Each year chart runs the full page width with a title that states the finding and its low and high marked; "How far films get" becomes 100 squares; "How far to trust these" shrinks to one line under the title, full text at the bottom.
- 2026-12-03: A chart's title runs the full width of its chart, never wrapped into a narrow column above it. Joe: "Why don't these headers expand the whole length of the graph? I hate when you do this."
- 2026-12-03: Stars get hub pages like directors: every actor billed in the top three of three or more films, at /stars/, linked from film pages (a Starring row, the Starring list and the full cast), the Numbers star rankings and the footer.
- 2026-12-04: The 404 for a film the shelf doesn't have: option C (mockups in ~/Downloads/mockups-2026-12-04). It names the film, says we haven't checked it, links "Search bechdeltest.com for <title>", lists the closest shelf films when any match, and fills in the shelf search; no FAIL stamp there, and the poster bloom stays. Never present a guess as fact (Joe: "how do we know what it's searching for, what if it's random?"): only a film-shaped address (title words with at least one real word, then a year from 1874 to next year) gets that version; anything else gets the plain 404 with no film named and no outside link.
- 2026-12-03: The Numbers star ranking ranks women and men apart, each against their own, with the reason above it: a woman billed in the top three is already one of the two women the test asks for, so one combined list only sorted stars by gender.
- 2026-12-04: The plain 404 (any address that is not film-shaped) gets option A from the 404 review (mockups in .mockups/404-popular): the page stays as it is, with a "Best known on the shelf" row of the six films with the most IMDb votes (data/search-rank.json, the shelf search's ranking) as the homepage's tapes with their Passes/Fails stickers, then "Browse all N films". Picked over B, a numbered top-10 list, and C, famous-and-passing beside famous-and-failing shelves. The film-shaped 404 (option C above) is unchanged.
