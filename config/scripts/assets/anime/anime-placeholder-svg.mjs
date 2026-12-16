// Original, logo-free chibi placeholders for anime asset ids that have no generated art yet.

const PALETTES = {
  claude: { hair: '#c9693f', hairDark: '#9c4a28', bg: ['#fde7da', '#f6c7ad'], clip: 'star' },
  gpt: { hair: '#2f8f7a', hairDark: '#1d6656', bg: ['#dcf5ee', '#b4e6d8'], clip: 'hex' },
  gemini: { hair: '#4f7ff0', hairDark: '#3157c4', bg: ['#e2ebff', '#c7d6ff'], clip: 'sparkle' },
  grok: { hair: '#4b5563', hairDark: '#2b313a', bg: ['#e7e9ee', '#cdd2db'], clip: 'moon' },
  app: { hair: '#6a7cf5', hairDark: '#4552c4', bg: ['#e8e6ff', '#fcdcec'], clip: 'sparkle' },
  research: { hair: '#7b5cd6', hairDark: '#5539a8', bg: ['#ece6ff', '#d9ccff'], clip: 'book' },
  engineering: { hair: '#d58a1c', hairDark: '#a8660b', bg: ['#fff1d6', '#ffdca3'], clip: 'gear' },
  default: { hair: '#d65c95', hairDark: '#a83d70', bg: ['#ffe4f0', '#fcc8de'], clip: 'heart' }
}

function clipShape(kind, x, y, r, fill) {
  switch (kind) {
    case 'star':
      return `<path d="M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z" fill="${fill}"/>`
    case 'hex':
      return `<polygon points="${[0, 60, 120, 180, 240, 300]
        .map((a) => {
          const rad = (a * Math.PI) / 180
          return `${(x + r * Math.cos(rad)).toFixed(1)},${(y + r * Math.sin(rad)).toFixed(1)}`
        })
        .join(' ')}" fill="${fill}"/>`
    case 'sparkle':
      return `<path d="M${x} ${y - r}Q${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y}Q${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r}Q${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y}Q${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r}Z" fill="${fill}"/>`
    case 'moon':
      return `<path d="M${x + r * 0.4} ${y - r}A${r} ${r} 0 1 0 ${x + r * 0.4} ${y + r}A${r * 0.75} ${r * 0.75} 0 1 1 ${x + r * 0.4} ${y - r}Z" fill="${fill}"/>`
    case 'book':
      return `<rect x="${x - r}" y="${y - r * 0.7}" width="${r * 2}" height="${r * 1.4}" rx="${r * 0.2}" fill="${fill}"/><line x1="${x}" y1="${y - r * 0.7}" x2="${x}" y2="${y + r * 0.7}" stroke="#fff" stroke-width="${r * 0.18}"/>`
    case 'gear':
      return `<circle cx="${x}" cy="${y}" r="${r * 0.75}" fill="none" stroke="${fill}" stroke-width="${r * 0.45}" stroke-dasharray="${r * 0.42} ${r * 0.3}"/>`
    default:
      return `<path d="M${x} ${y + r * 0.8}C${x - r * 1.4} ${y - r * 0.1} ${x - r * 0.6} ${y - r * 1.2} ${x} ${y - r * 0.4}C${x + r * 0.6} ${y - r * 1.2} ${x + r * 1.4} ${y - r * 0.1} ${x} ${y + r * 0.8}Z" fill="${fill}"/>`
  }
}

/** A chibi head centered at (cx, cy) with radius r; hair, eyes, blush and a hair clip. */
function head(p, cx, cy, r, extras = '') {
  return `
  <path d="M${cx - r * 1.08} ${cy + r * 0.2}Q${cx - r * 1.25} ${cy + r * 1.35} ${cx - r * 0.7} ${cy + r * 1.45}L${cx + r * 0.7} ${cy + r * 1.45}Q${cx + r * 1.25} ${cy + r * 1.35} ${cx + r * 1.08} ${cy + r * 0.2}Z" fill="${p.hairDark}"/>
  <ellipse cx="${cx}" cy="${cy + r * 0.12}" rx="${r * 0.9}" ry="${r * 0.86}" fill="#ffe7da"/>
  <path d="M${cx - r * 1.05} ${cy + r * 0.25}Q${cx - r * 1.1} ${cy - r * 1.1} ${cx} ${cy - r * 1.08}Q${cx + r * 1.1} ${cy - r * 1.1} ${cx + r * 1.05} ${cy + r * 0.25}Q${cx + r * 0.7} ${cy - r * 0.35} ${cx + r * 0.32} ${cy - r * 0.18}Q${cx + r * 0.12} ${cy - r * 0.5} ${cx - r * 0.05} ${cy - r * 0.15}Q${cx - r * 0.35} ${cy - r * 0.55} ${cx - r * 0.5} ${cy - r * 0.12}Q${cx - r * 0.8} ${cy - r * 0.3} ${cx - r * 1.05} ${cy + r * 0.25}Z" fill="${p.hair}"/>
  <ellipse cx="${cx - r * 0.36}" cy="${cy + r * 0.28}" rx="${r * 0.13}" ry="${r * 0.19}" fill="#2a2440"/>
  <ellipse cx="${cx + r * 0.36}" cy="${cy + r * 0.28}" rx="${r * 0.13}" ry="${r * 0.19}" fill="#2a2440"/>
  <circle cx="${cx - r * 0.32}" cy="${cy + r * 0.2}" r="${r * 0.05}" fill="#fff"/>
  <circle cx="${cx + r * 0.4}" cy="${cy + r * 0.2}" r="${r * 0.05}" fill="#fff"/>
  <ellipse cx="${cx - r * 0.58}" cy="${cy + r * 0.55}" rx="${r * 0.15}" ry="${r * 0.08}" fill="#ff9fbf" opacity="0.7"/>
  <ellipse cx="${cx + r * 0.58}" cy="${cy + r * 0.55}" rx="${r * 0.15}" ry="${r * 0.08}" fill="#ff9fbf" opacity="0.7"/>
  <path d="M${cx - r * 0.09} ${cy + r * 0.6}Q${cx} ${cy + r * 0.7} ${cx + r * 0.09} ${cy + r * 0.6}" stroke="#a24a5a" stroke-width="${r * 0.05}" fill="none" stroke-linecap="round"/>
  ${clipShape(p.clip, cx + r * 0.72, cy - r * 0.52, r * 0.2, '#ffffff')}
  ${clipShape(p.clip, cx + r * 0.72, cy - r * 0.52, r * 0.14, p.hairDark)}
  ${extras}`
}

function gradient(id, [a, b]) {
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
}

function paletteFor(assetId) {
  const key = assetId.replace(/^(mascot|avatar|mode)-/, '')
  return PALETTES[key] ?? PALETTES.default
}

export function placeholderSvg(assetId) {
  const p = paletteFor(assetId)
  if (assetId.startsWith('avatar-')) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${gradient('g', p.bg)}
  <circle cx="64" cy="64" r="64" fill="url(#g)"/>
  <clipPath id="c"><circle cx="64" cy="64" r="64"/></clipPath>
  <g clip-path="url(#c)">${head(p, 64, 62, 40)}</g>
</svg>\n`
  }
  if (assetId === 'empty-state') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">${gradient('g', PALETTES.app.bg)}
  <rect x="70" y="120" width="260" height="140" rx="28" fill="url(#g)" opacity="0.65"/>
  <rect x="96" y="146" width="208" height="88" rx="18" fill="none" stroke="${PALETTES.app.hair}" stroke-width="3" stroke-dasharray="10 9" opacity="0.6"/>
  ${head(PALETTES.app, 200, 108, 62)}
  ${clipShape('sparkle', 82, 70, 14, '#fbbc04')}
  ${clipShape('sparkle', 322, 92, 10, '#3186ff')}
  ${clipShape('sparkle', 300, 40, 7, '#e0559a')}
</svg>\n`
  }
  // Mascots and mode characters: a bust with shoulders.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 320">${gradient('g', p.bg)}
  <path d="M40 320Q44 228 128 222Q212 228 216 320Z" fill="${p.hair}" opacity="0.9"/>
  <path d="M96 236L128 270L160 236" fill="#ffffff" opacity="0.9"/>
  ${head(p, 128, 140, 84)}
  ${clipShape('sparkle', 34, 64, 12, p.hair)}
  ${clipShape('sparkle', 226, 210, 9, p.hairDark)}
</svg>\n`
}
