const SVG = 'http://www.w3.org/2000/svg';

export function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Missing #${id}`);
  return found;
}

export function arrow(angle: number): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M2.5 8h10M8.5 4l4 4-4 4');
  path.setAttribute('transform', `rotate(${-angle} 8 8)`);
  for (const [name, value] of Object.entries({ fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) {
    path.setAttribute(name, value);
  }
  svg.append(path);
  return svg;
}

export function swatch(color: string): HTMLSpanElement {
  const dot = document.createElement('span');
  dot.className = color === 'natural' ? 'dot is-natural' : 'dot';
  if (color !== 'natural') dot.style.backgroundColor = color;
  return dot;
}
