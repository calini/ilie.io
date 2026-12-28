// All artwork is drawn here as SVG: no image files, sharp at any size.
const TINTS = [ // light, body, deep edge
  ['#ff8a75', '#e2200f', '#7a0a02'], ['#7df07a', '#12a01c', '#04500a'], ['#7f9bff', '#1a35e0', '#070f74'],
  ['#a5f3ff', '#1fb4d6', '#07566e'], ['#ffa3f6', '#d828cb', '#6d0a68'], ['#fff9a0', '#e8cf0c', '#7d6a00'],
]
const shine = `<ellipse cx="37" cy="25" rx="19" ry="11" transform="rotate(-28 37 25)" fill="url(#shine)"/><path d="M24 76a37 37 0 0 0 52 0a44 44 0 0 1-52 0z" fill="#fff" opacity=".28"/>`
const shadow = `<ellipse cx="53" cy="55" rx="44" ry="43" fill="#000" opacity=".28"/>`

export const defs = `
<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
<radialGradient id="edge" cx=".45" cy=".4" r=".6"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<radialGradient id="ink" cx=".38" cy=".3" r=".75"><stop stop-color="#6a6d75"/><stop offset=".45" stop-color="#1b1c20"/><stop offset="1" stop-color="#000"/></radialGradient>
${TINTS.map(([a, b, c], i) => `<radialGradient id="g${i + 1}" cx=".4" cy=".34" r=".68"><stop stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>
<symbol id="b${i + 1}" viewBox="0 0 100 100">${shadow}<circle cx="50" cy="50" r="44" fill="url(#g${i + 1})"/>${shine}</symbol>`).join('')}
<symbol id="b7" viewBox="0 0 100 100">${shadow}${[['#e2200f', 44], ['#ff8a00', 37], ['#ffe11a', 30], ['#1fae2b', 23], ['#1fa6e0', 16], ['#5a2be0', 8]].map(([f, r]) => `<circle cx="50" cy="50" r="${r}" fill="${f}"/>`).join('')}<circle cx="50" cy="50" r="44" fill="url(#edge)"/>${shine}</symbol>
<symbol id="b8" viewBox="0 0 100 100">${shadow}<circle cx="50" cy="50" r="44" fill="url(#ink)"/><circle cx="50" cy="52" r="20" fill="#f6f4ea"/><g fill="none" stroke="#111" stroke-width="4.6"><circle cx="50" cy="46" r="5.2"/><circle cx="50" cy="57.6" r="6.4"/></g><ellipse cx="35" cy="22" rx="17" ry="8" transform="rotate(-28 35 22)" fill="url(#shine)"/></symbol>`

export const ball = v => (v ? `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#b${v}"/></svg>` : '')

// Seven-segment digits
const SEG = ['M3 1h12l-2.5 3h-7z', 'M16 2v13l-3-2V5z', 'M16 17v13l-3-3v-8z', 'M3 31h12l-2.5-3h-7z', 'M2 17v13l3-3v-8z', 'M2 2v13l3-2V5z', 'M3 16l2-1.6h8l2 1.6-2 1.6H5z']
const ON = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111]
export const led = (n, width) => {
  const d = String(n).padStart(width, '0')
  return `<svg viewBox="0 0 ${d.length * 19} 32" role="img" aria-label="${n}" fill="currentColor">${[...d].map((c, i) => `<g transform="translate(${i * 19})">${SEG.map((p, k) => `<path d="${p}"${ON[c] >> k & 1 ? '' : ' opacity=".09"'}/>`).join('')}</g>`).join('')}</svg>`
}
