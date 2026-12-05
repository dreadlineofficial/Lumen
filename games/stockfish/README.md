# Stockfish (used by the Raghuvir bot in Lumen Chess)

These two files are **Stockfish.js 19, lite single-threaded build**, unmodified, from the
`stockfish` npm package version 19.0.1:

- `stockfish-19-lite-single.js` (sha256 `ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a`)
- `stockfish-19-lite-single.wasm` (sha256 `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de`)

Stockfish is free software under the GNU General Public License v3 (see `COPYING.txt`).

- Stockfish: https://github.com/official-stockfish/Stockfish
- Stockfish.js (the WebAssembly port, with its full source): https://github.com/nmrugg/stockfish.js

`games/chess.html` runs it in a Web Worker and talks to it over the standard UCI protocol.
The other bots use Lumen's own engine (`games/chess-engine.js`).
