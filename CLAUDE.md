# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A Chrome extension (Manifest V3) that enhances the Criterion Channel website (`criterionchannel.com`) by turning movie metadata text into clickable search links and displaying supplemental genre information from TMDB.

## Loading the Extension for Development

1. Open `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" and select this directory
4. After editing `content.js`, click the reload icon on the extension card, then hard-refresh the Criterion Channel tab

No build step — the extension runs directly from source files.

## Site Architecture (criterionchannel.com)

- **Platform**: Vimeo VHX OTT (`criterionchannel.vhx.tv` backend)
- **Rendering**: Full SPA — all movie detail content is JS-rendered after page load. Static HTML fetches will not contain metadata. DOM must be accessed via a live browser context.
- **Search**: Powered by Algolia. Search URL pattern: `https://www.criterionchannel.com/search?q=QUERY`
- **Genre filter**: `https://films.criterionchannel.com/?genre=GENRE` (lowercase genre name)

## Target Page: Movie Detail

Example: `https://www.criterionchannel.com/the-devil-s-advocate`

Below the movie player, two metadata lines appear:
```
Directed by Taylor Hackford • 1997 • United States
Starring Keanu Reeves, Al Pacino, Charlize Theron
```

**Confirmed DOM structure** (inspected via Chrome DevTools):
```html
<p>Directed by Taylor Hackford • 1997 • United States
<br>Starring Keanu Reeves, Al Pacino, Charlize Theron</p>
```
Both lines share a single `<p>` element, separated by a `<br>`. No class names are present on this element. The content script matches the container by checking that its `textContent` contains both `"Directed by"` and `"Starring"`, then walks child nodes to process each text node individually while preserving the `<br>`.

**Processed flag**: Elements that have been enhanced are marked with `data-cc-enhanced="true"` to prevent double-processing.

**Read-more container**: The metadata `<p>` lives inside `div.read-more-wrap`, which has `max-height: 105px; overflow: hidden` — this is the site's truncation mechanism for the description. Any elements inserted inside this div consume the height budget and push the description out of view. Genre tags must be inserted *outside* this container.

## Content Script Design

`content.js` is the only script. It:

1. Runs a `MutationObserver` on `document.body` to handle SPA navigation — the observer fires `enhancePage()` whenever DOM subtrees change
2. `enhancePage()` queries `<p>` elements and regex-tests their text content for both `"Directed by"` and `"Starring"`
3. Matching elements are rebuilt using `DocumentFragment` with `<a>` tags wrapping each linkable value
4. Search links point to `https://www.criterionchannel.com/search?q=ENCODED_VALUE`
5. If `showGenres` is enabled and a TMDB API key is set, genre tags are fetched from TMDB and rendered as pill-style `<a>` tags above the metadata block, linking to `https://films.criterionchannel.com/?genre=GENRE`

**Regex patterns**:
- Directed by line: `/^Directed by\s+(.+)$/` — segments split on ` • `; years detected by `/^\d{4}$/`; multiple directors split on `, ` or ` and `
- Starring line: `/^Starring\s+(.+)$/` — actors split on `, `

**Settings** (stored in `chrome.storage.sync`):
- `linkDirector` (bool, default true)
- `linkYear` (bool, default true)
- `linkCountry` (bool, default true)
- `linkActors` (bool, default true)
- `showGenres` (bool, default false)
- `tmdbApiKey` (string, default '')

## Genre Tags (TMDB)

- API endpoints used: `https://api.themoviedb.org/3/search/movie` and `https://api.themoviedb.org/3/genre/movie/list`
- `host_permissions` in manifest includes `https://api.themoviedb.org/*`
- Genre map (id → name) is cached in memory across SPA navigations
- `getMovieTitle()` iterates all `<h1>` elements to find the first non-empty one (the first h1 on the page is often empty); falls back to `document.title` split on ` - ` or `|`
- `getGenreAnchor(metaEl)` walks up the DOM from the metadata element to find `.read-more-wrap`; the genre row is inserted `beforebegin` that container so it appears above the metadata, outside the height-constrained div
- Genre tag links use lowercase genre names: `https://films.criterionchannel.com/?genre=drama`

## Known Issues / Notes

- **Genre taxonomy mismatch**: TMDB genres don't always align with Criterion's internal genre tags. E.g. TMDB may return "Mystery" but Criterion has no Mystery filter, so the link returns no results. Not currently a priority to fix.
- **Search result quality**: Linking year (e.g. "1997") or country to a search may return noisy results. Toggleable via settings.
- **SPA navigation**: VHX uses pushState routing. The MutationObserver handles re-processing; debounced at 100ms to prevent re-entrancy.
