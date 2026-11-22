# The chains' shop fronts as pictures (Higgsfield): waiting for credits

The fronts under Warsaw's signs are painted by code now (`client/real-city-fronts.js paint()`: a frame and a door in the
chain's colours, shelves or lamps behind the glass). A picture of a real-looking front would replace `paint()`'s window
for the chains that are most often seen. Not made yet: the account had 1.41 credits on 2026-11-22.

## Which, and how

The six most frequent (`node tools/real-city/osm-places.mjs` counts them): Rzabka (207), Karfur Ekspres (40), Grin Kafe
Nero (35), Gorąco Polecamy (34), Poczta Polna (34), Rossmen (33). One picture each, plus one each for a plain shop, a
café, a chemist's, a bank (the places of no chain): ten pictures.

Each: `generate_image` (`nano_banana_pro`), 1024×640, prompt:

> Flat orthographic front view of a small European city shop front at street level, {WHAT}, glass shop window with
> {WARES} visible inside, a glass door on the {SIDE}, frame painted {COLOUR}, no text, no letters, no logos, no people,
> evenly lit, stylized game texture, clean edges, the front fills the whole picture edge to edge

- Rzabka: WHAT `a small convenience store`, WARES `drinks fridges and snack shelves`, COLOUR `bright green #2f8a3b`
- Karfur Ekspres: `a small supermarket`, `grocery shelves`, `blue #1c4fa0`
- Grin Kafe Nero: `a coffee shop`, `a counter, warm lamps, small tables`, `dark green #1f3b2c`
- Gorąco Polecamy: `a bakery kiosk`, `bread and pastries`, `red #e2001a`
- Poczta Polna: `a post office`, `a counter and parcel shelves`, `red #d62a2a`
- Rossmen: `a drugstore`, `cosmetics shelves`, `red #c8102e`
- plain shop / café / chemist's / bank: the same with a neutral grey, dark wood, green, navy frame

No text in the picture: the name is the sign's (`real-city-signs.js`), and a picture with a chain's real logo is the
thing we do not copy.

## Into the game

`node tools/hf/want.mjs tex/front-<key>.jpg <url>` for each → the owner's `hf-fetch.bat` → pack them into one sheet
(`assets/tex/fronts.jpg`, a row of cells, as `tools/textures/pack.py` does the facades) → `real-city-fronts.js` draws a
chain's cell from the sheet into its place's cell (`drawImage`, stretched to the front's width, the door kept 1 m: draw
the door's third and the window's two thirds apart) instead of `glass()`, and keeps `paint()` while the sheet has not come.
