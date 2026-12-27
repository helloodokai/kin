# 0014: Firecrawl, for search and for pages a plain fetch cannot read

Status: accepted
Scope: `search_start`, `web_pages`, `may_scrape`, `scrape_start`, `fetch_sent` in main.vow; `firecrawl_lines` and
`thin_page` in turn.vow; the Firecrawl key and search choice in the settings

## Context

kin fetches raw HTML and keeps its text. Pages built by script, and sites that turn robots away, come back
empty, and kin spends a step trying another way. Its searches give titles and snippets, so research is search,
then fetch, then read. Firecrawl reads a page in a real browser and gives clean markdown, and its search can read
each result's page as it searches.

## Decision

- Firecrawl is a key in the settings (`FIRECRAWL_API_KEY`, in the keychain, sent only to api.firecrawl.dev) and a
  web search choice. On Automatic it is used first when its key is there; then Ollama's, then the model's own.
- Its search (`POST /v2/search`, 5 results, each page read as markdown) runs as a background job like the others.
  Asked for pictures, its image search runs too, so pictures come from across the web, not only Wikimedia Commons.
- A fetch stays a plain fetch. When the page comes back turned away (403, 429, 503) or as a page built by script
  with little text (`thin_page`), kin reads it again through Firecrawl (`POST /v2/scrape`), in the background,
  once. Only a plain GET with none of their keys in it goes: a page behind their own sign-in never leaves the Mac.
- Facts pulled off a page (`pull`) take ten seconds or more, so the page's own words are read first, its tables kept as
  rows (`looks_first`, `reads_whole`). Only a page that is not all there that way is pulled from, or one kin has read
  and still lacks the fact.
- Out of credits (402), a refused key (401) or too many requests (429) is said plainly, and kin tries another way.

## Consequences

- Fewer dead ends on script-built and guarded sites, and research often needs no separate fetch.
- What kin searches for, and pages it could not read itself, go to Firecrawl, which bills by use (about 7 credits
  for a search that reads 5 pages, 1 per page read).
