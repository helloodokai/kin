# 0081 kin knows what it has, and uses it unasked

Status: accepted, 2026-12-24. Adds to ADR 0014 (Firecrawl), 0068 (paint) and 0080 (keys live in the settings).

## Context

Asked for a picture "with Nano Banana", kin asked for a key it already had: the prompt never named the model, so a name it
did not know looked like a new service. Asked for a picture true to a photo from the web, it had no way to give the painter
one, and wrote an ability of its own to do it. Firecrawl was only ever a search and a fallback.

## Decision

- **The model is told every service it has, by name and by what it is for**, built from the keys and choices in the
  settings (`services_told`), so asked what it can do it answers from there.
- **What a service can do is a word on an action kin already has**, never an address to call. The model picks what it wants;
  kin knows where that goes. Paint: `from` (up to six pictures), `alone`, `sides`, `fine`. Fetch: `pull` (facts off a page as
  data), `site` (a site's pages). Search: `among` papers, laws or code.
- **A photo of theirs is never quietly swapped for a new picture.** A paint that names no picture while one is before kin is
  asked once which they meant.
- **They are used when they fit**, not only when named: a price list is pulled as data, "do studies say" looks in papers, an
  invitation is painted.
- **A form for a provider's key is refused**, as is an ability that wants one under another name. With the key there, kin is
  told to use it; without, to say it goes in the settings.
- **The settings' keys can be used by name** in a fetch or an ability, each only at its own provider's address.
- **With no Firecrawl key** the same actions still work: a plain fetch of the page, a plain search.
- **"Paint me..." is a painting.** The flock only takes a thing they ask to see.

**Facts off a page hang on names** (added for 0.47.0). Asked to compare two phones, kin gave one the price of a third that
the shop had put beside them, and said it had read it there. The reader had been left to give the facts in any shape, and gave
two phones with no names. Now each fact belongs to a thing the page names and is copied as the page writes it, a number the page
does not have is dropped, and the page's own words come with the facts, in their order: where the two differ, the page is right.

## Left out

Firecrawl's crawl and agent (slow, and cost more than one ask should). Its laws are mostly American. Nano Banana's layers,
depth maps and drawn-on masks: nobody asks for them in words, and changing a picture by saying so covers it.
