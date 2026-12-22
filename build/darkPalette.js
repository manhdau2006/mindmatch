// Derive dark variants for existing colors, including the legacy page styles
// and Tailwind utilities. Keep alpha channels and branded button colors.
const colors = /#[\da-f]{3,8}\b|\brgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)(?:\s*[,/]\s*(var\([^)]+\)|[\d.]+%?))?\s*\)|\b(?:white|black)\b/gi;

function alternate(color, property) {
  const match = /^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)(?:\s*[,/]\s*(.+))?\)$/i.exec(color);
  let rgb, alpha;
  if (match) {
    rgb = match.slice(1, 4).map(Number);
    alpha = match[4]?.trim();
  } else {
    let hex = ({ white: 'ffffff', black: '000000' })[color] || color.slice(1);
    if (hex.length <= 4) hex = [...hex].map(c => c + c).join('');
    rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    if (hex.length === 8) alpha = parseInt(hex.slice(6), 16) / 255;
  }
  const low = Math.min(...rgb), high = Math.max(...rgb);
  let dark;
  if (/^(color|fill|stroke)$/.test(property)) {
    if (low >= 185) return color;
    dark = rgb.map(c => 155 + c * .36);
    if (high < 85) dark = [221, 228, 240];
  } else if (low >= 155) {
    const base = /border|outline|divide/.test(property) ? 54 : 22;
    dark = rgb.map((c, i) => base + (c - low) * .24 + i * 5);
  } else return color;
  return `rgb(${dark.map(Math.round).join(' ')}${alpha ? ' / ' + alpha : ''})`;
}

export const darkPalette = {
  postcssPlugin: 'mindmatch-dark-palette',
  OnceExit(root) {
    root.walkDecls(decl => {
      if (!/^(color|background.*|border.*|outline.*|fill|stroke|--tw-gradient.*|--[\w-]+)$/.test(decl.prop) ||
        /url\(|light-dark\(/.test(decl.value)) return;
      const themed = decl.value.replace(colors, color => {
        const dark = alternate(color, decl.prop);
        return dark === color ? color : `light-dark(${color}, ${dark})`;
      });
      if (themed !== decl.value) decl.cloneAfter({ value: themed });
    });
  },
};
