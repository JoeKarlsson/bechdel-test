# Bechdel Script Test

Read DESIGN.md before any visual change; update it in the same commit.

A film page, once live, keeps answering. Fixing a film's title or year changes its address, and removing a film removes its page: add the old address to `site/redirects.json` (pointing at the film's new page, or `/films/` for a removed film). CI (`site/scripts/check-published-urls.mjs`) fails the deploy when a live page would vanish.
