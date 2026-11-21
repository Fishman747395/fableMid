// The stream studio's numbers (tools/stream/studio.js). Units: seconds, characters, points.
export const STUDIO = {
  port: 8093, // the studio's own address on the home PC: http://127.0.0.1:8093 (never the game's 8092)
  host: '127.0.0.1', // only this computer: the studio is reached through the remote desktop, never from the network
  game: 'https://gta.mid.now', // the game's public address, shown on the stream (its QR picture: overlay-qr.png)
  idea: { min: 5, max: 300, every: 600 }, // a viewer's idea: characters at least and at most; s between two ideas of one viewer
  overlay: { ideas: 4, prompters: 5, every: 2 }, // how many of each the overlay shows; s between two looks at the state
  weights: [1, 3, 5], // points an idea's author gets when it is built: a small thing, a big one, a key one (the owner picks)
  save: 2, // s after a change before the state is written
  // The owner's rule (21 Nov): the AI's weekly limits spent at most this share a day, % of the week (Opus 14 × 7 ≈ the
  // week; Fable 20 × 5). Its numbers are typed by the owner from Claude's usage page: nothing here can read them.
  budget: { opus: 14, fable: 20, keep: 300 }, // %/day; keep: how many of her entries are kept
};
