import { HEADER, NOISE } from '../shaders';

export const VISTA_SIZE = { full: 720, light: 240 } as const;
/** The view is drawn in this many slices, so that none of them holds up the call. */
export const VISTA_SLICES = 24;

/** The Himalayas at first light. Slow to draw, so it is drawn once and kept as a picture. */
export const EVEREST = `${HEADER}
in vec2 uv; out vec4 color;
${NOISE}
const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);
float ground(vec2 at, int octaves) {
  vec2 q = at * 0.36;
  float height = 0.0, size = 1.0, before = 1.0;
  for (int i = 0; i < octaves; i++) {
    float crest = 1.0 - abs(noise(q + 17.0) * 2.0 - 1.0);
    crest *= crest;
    height += crest * size * before;
    before = clamp(crest * 1.3, 0.0, 1.0);
    q = TURN * q * 2.03 + 3.1;
    size *= 0.47;
  }
  // The summit stands clear of the range, and a valley runs up to it.
  vec2 far = at - vec2(0.6, 13.0);
  float summit = max(0.0, 1.0 - length(far * vec2(0.20, 0.15)));
  height = height * mix(0.75, 1.25, smoothstep(3.0, 11.0, at.y)) + pow(summit, 1.15) * 3.9;
  return height * smoothstep(0.2, 3.2, abs(at.x + sin(at.y * 0.5) * 0.7) + at.y * 0.22) - 0.2;
}
void main() {
  vec2 p = uv * 2.0 - 1.0;
  vec3 eye = vec3(0.0, 2.15, -1.6);
  vec3 ray = normalize(vec3(p.x * 0.62, p.y * 0.62 + 0.10, 1.0));
  vec3 sun = normalize(vec3(0.85, 0.36, -0.12));
  vec3 sky = mix(vec3(0.98, 0.78, 0.60), vec3(0.17, 0.33, 0.62), smoothstep(-0.02, 0.5, ray.y));
  sky += vec3(1.0, 0.6, 0.3) * pow(max(0.0, dot(ray, normalize(vec3(0.7, 0.12, 1.0)))), 9.0) * 0.32;
  float wisps = fbm(vec2(ray.x * 3.0 + 4.0, ray.y * 13.0));
  sky = mix(sky, vec3(1.0, 0.90, 0.83), smoothstep(0.5, 0.85, wisps) * 0.5);
  float away = 0.3; bool isHit = false;
  for (int i = 0; i < 150; i++) {
    vec3 at = eye + ray * away;
    float gap = at.y - ground(at.xz, 5);
    if (gap < 0.0015 * away) { isHit = true; break; }
    if (away > 34.0) break;
    away += gap * 0.38 + 0.002 * away;
  }
  vec3 result = sky;
  if (isHit) {
    vec3 at = eye + ray * away;
    float step_ = 0.0016 * away;
    float here = ground(at.xz, 10);
    vec3 normal = normalize(vec3(here - ground(at.xz + vec2(step_, 0.0), 10), step_, here - ground(at.xz + vec2(0.0, step_), 10)));
    float shadow = 1.0, reach = 0.06;
    for (int i = 0; i < 28; i++) {
      vec3 s = at + sun * reach;
      float gap = s.y - ground(s.xz, 5);
      shadow = min(shadow, 9.0 * gap / reach);
      reach += clamp(gap, 0.05, 0.6);
      if (shadow < 0.0) break;
    }
    float lit = clamp(dot(normal, sun), 0.0, 1.0) * clamp(shadow, 0.0, 1.0);
    // Snow lies where it is flat enough, and rock shows on the steep faces.
    float snow = smoothstep(0.40, 0.62, normal.y + (fbm(at.xz * 9.0) - 0.5) * 0.35 + at.y * 0.03);
    vec3 rock = mix(vec3(0.17, 0.155, 0.16), vec3(0.31, 0.27, 0.25), noise(vec2(at.x * 4.0, at.y * 22.0)));
    vec3 surface = mix(rock, vec3(0.93, 0.95, 1.0), snow);
    result = surface * (lit * vec3(1.65, 1.22, 0.88) + vec3(0.25, 0.36, 0.56) * (0.55 + 0.45 * normal.y));
    result = mix(result, vec3(0.74, 0.76, 0.86), 1.0 - exp(-pow(away * 0.042, 1.7)));
    result = mix(result, vec3(0.86, 0.85, 0.92), exp(-max(0.0, at.y - 0.1) * 2.6) * smoothstep(1.0, 9.0, away) * 0.8);
  }
  color = vec4(pow(clamp(result, 0.0, 1.0), vec3(0.92)), 1.0);
}`;
