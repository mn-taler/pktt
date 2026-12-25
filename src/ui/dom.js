export function bindDisclosure(toggle, panel) {
  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
}

export function bindSectionToggle(toggle, panel) {
  if (!toggle || !panel) return;
  if (!toggle.querySelector('.tree-arrow')) toggle.appendChild(createTreeArrow());
  bindDisclosure(toggle, panel);
}

export function svgIcon(attrs, inner) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  Object.entries(attrs).forEach(([key, value]) => svg.setAttribute(key, value));
  svg.appendChild(inner);
  return svg;
}

export function createTreeArrow() {
  const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  polyline.setAttribute('points', '9 18 15 12 9 6');
  return svgIcon({
    class: 'tree-arrow',
    viewBox: '0 0 24 24',
    width: '16',
    height: '16',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2.5',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }, polyline);
}
