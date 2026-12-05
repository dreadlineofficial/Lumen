# Zenith's engine (Lumen Chess)

`zenith.js` and `zenith.wasm` are **Stockfish.js 19, full single-threaded build** (full-size NNUE network),
unmodified except for the file names, from the `stockfish` npm package version 19.0.1:

- `zenith.js` (sha256 `8071dee87312f74805a859de933e1a1ef465579ab1a51fbd597388cdce9d444d`)
- `zenith.wasm` (sha256 `991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740`)

Stockfish is free software under the GNU General Public License v3 (see `COPYING.txt`).

- Stockfish: https://github.com/official-stockfish/Stockfish
- Stockfish.js (the WebAssembly port, with its full source): https://github.com/nmrugg/stockfish.js

`games/chess.html` downloads `zenith.wasm` once (it is kept in the browser's cache storage),
then runs it in a Web Worker over the standard UCI protocol.
