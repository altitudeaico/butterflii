# Butterflii commission studio concepts

Branch: `brand/commission-studio-concepts`. Design exploration only. No production routes, checkout, records, artwork assets or deployment configuration are changed.

Open `index.html` and use the three direction controls at the top. It is a standalone HTML prototype using the studio’s existing public artwork photographs; an internet connection is required for those images. The enquiry control opens an explanatory preview without collecting data or sending messages.

| Direction | Character | Palette |
| --- | --- | --- |
| The Drawing Room | Intimate, editorial, established | Oxblood, warm ivory, muted brown |
| The New Salon | Youthful, cultured, independent | Dark olive, pale stone, lilac |
| The Private Collection | Restrained, formal, gallery-led | Ink, parchment, muted brass |

## Shared commercial model

- Original commissions only. No merchandise, reproductions, shopping basket or direct purchase of past work.
- Past pieces form a portfolio and may inspire a conversation; each new painting remains unique.
- Enquiry, personal conversation, agreed proposal, then private reservation payment.
- Working reservation rate: 50%, credited to the final commission price. This remains configurable in the future implementation. The concept collects no payment.
- Owner’s proposed non-refundable policy is recorded as a requirement for terms review, not published as an unconditional consumer promise.
- Remaining payment milestones and production times are agreed in the proposal; no invented turnaround, exclusivity, collector credentials or investment promises.
- Enquiries and arrangements are parent-managed. No child’s contact details, precise location or school information are exposed.

## Design review

Choose the atmosphere and typography first. Existing artwork photos are shown intact, including their easels; a future photography pass should capture consistent, accurate colour, clear edges and surface detail. Do not digitally fabricate scale, framing or installed artwork as factual product photography.

Copy is a creative proposal, not a verified artist statement. Confirm the artist’s own wording before release. No concept has been merged or deployed.

## Purple studio entrance revision

Open `new-salon.html` for the selected direction developed as an illustrated studio space: purple plaster walls, window light, viewing wall, timber worktable and olive bench. The existing butterfly SVG is copied unchanged from the public homepage and paired with the editorial wordmark. Select either artwork to inspect its actual photograph; enquiry controls open a non-submitting preview. Room and framing are expressly illustrative. No real installation, dimensions or artist quotes are fabricated. Purple uses the existing #c45ef5 signature with deeper plum surfaces.

## Approved photographic direction

`purple-studio.html` uses `assets/purple-studio-backdrop.png`, an AI-generated imagined purple salon backdrop created from the approved atmosphere study. It contains no baked-in logo, text or painting. The unchanged butterfly SVG, navigation, actual artwork photographs and text remain separate HTML elements. The backdrop is conceptual, not a documentary image of the artist’s physical workspace. Earlier concepts remain available for comparison.

## GitHub branch preview

This branch now uses scripts/build-concept.cjs and server/concept-worker.ts for its isolated Cloudflare branch preview. The build serves the photographic study at / and bundles its backdrop and artwork images locally. API requests return 404; checkout is disabled and no database binding is declared. Main and its public deployment configuration are unchanged. Do not merge the branch-specific Wrangler configuration into production.

## Actual studio logo

The current photographic concept uses the existing transparent purple butterfly PNG from hq/public/logo-mark.png, byte-for-byte, in its header and footer. It replaces the legacy gold SVG mark while preserving the refined text wordmark. No logo redrawing, recolouring or image generation is applied.

## Framed gallery and per-work labels

The gallery uses a generated gold frame and brass picture-light setting with actual artwork photographs overlaid in HTML. The label overlays the painting and includes the original purple butterfly logo. Lemons starts lower-left; each galleryWorks record has independent cardPosition and mobileCardPosition fields accepting bottom-left, bottom-right, top-left or top-right. Review controls allow trying corners without persisting a change; refresh restores the configured values. Artwork details use a native dialog and the full unmodified original photograph without any label overlay. The framed thumbnail is a cropped presentation. Room/framing are illustrative. No checkout or enquiry submission is enabled.

## Full portfolio and pagination

Homepage shows three selected works and links to selected-works.html. Dedicated gallery includes all nine originals, with six per page above 700px and three per page on smaller screens. URL page state supports back/forward navigation. Resizing keeps the first visible work in view. Artwork details offer Previous work/Next work across all nine, with boundary buttons disabled. Labels retain independent desktop/mobile settings; original photographs open unobstructed. Three Node tests cover complete traversal, page bounds, responsive anchors and enquiry-only data.


## Elsie and artwork media

`elsie.html` is the dedicated artist page. `studio-content.mjs` is the shared media and channel registry used by the artist journal, homepage and artwork details. Each item has a stable ID, media type, category, caption, `artworkSlugs` array and explicit `published: true` flag. Items without that flag stay out of every public collection. Multiple work associations are supported.

Real source files currently available: two Elsie portraits and nine artwork photographs. No process or customer handover media has been supplied. Do not relabel these photographs as process or handover media. Add new image/video assets to the concept build and attach them to the relevant artwork slugs. Direct video supports optional caption tracks; externally hosted films use a poster and a link to the original platform, without automatically loading social embeds.

Existing Instagram and TikTok URLs come from the original storefront. Elsie’s YouTube URL and expanded bio details are awaiting the parent. Add the confirmed YouTube URL to `socialChannels`; it will appear on the artist page, homepage and gallery social section together.


## Golden Hour and HQ editing

Golden Hour is the newest gallery entry, with a provisional title and stable UUID. Its attached handover film is the parent-supplied 1001187376.mp4 (17.73 seconds), with 1001187401.jpg as the artwork photograph. The earlier 43-second video is not attached: it shows a different painting and its association has not been confirmed.

HQ integration remains required. The current HQ artwork workspace allows artist submissions and edits after requested changes, but does not edit this public portfolio. Keep the stable artwork ID and media links unchanged when title/description are edited. Intended flow: Elsie edits a draft in HQ; parent reviews/publishes it; public title, description, category, dimensions and media order are read from the published record. Slugs remain stable, with redirects if intentionally changed. Do not imply that source-file edits currently synchronise with HQ.
