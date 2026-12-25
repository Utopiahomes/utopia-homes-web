# Owner-editable wording

Ray, 2026-11-23: utopiahomes.com is editable from the Stoin owner editor (`app.stoin.ai/owner?site=utopiahomes.com`), like raymonddeluca.com.

- `home.json`: home page wording.
- `about.json`, `about-ray.json`, `about-meghan.json`, `list-your-home.json`, `contact.json`, `membership.json`: those pages' wording and photos.
- `navigation.json`: the footer's words and social links (an empty link is hidden).
- `house-page.json`: wording shared by every house page.
- `stays.json`: each house's own wording, by slug. Facts code reads (name, guests, parking, pets, Lodgify ids) stay in `content/properties.ts`.

Keep every key; change only the wording. Publishing from the editor runs `scripts/apply-site-edits.mjs`, which changes only these files. The private edit copy (Vercel project `utopia-homes-edit`, `SITE_EDIT_MODE=1`) marks each string so the owner can click it (`lib/edit/`, `editor/`, `app/stoin-edit/`).

`links.json` holds where a button or link written in a page goes, when the owner changed it in the
editor (`editor/links.mjs`). `lists.json` also holds which rows of the lists in `editor/row-lists.mjs`
show, and in what order; a row taken out keeps its words in its own file.
