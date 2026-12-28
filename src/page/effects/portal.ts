import { STAGE } from './common';

/**
 * Doctor Strange's portal. The ring of sparks grows from the circle that was drawn until it stands
 * around the person. They step back into the place behind it, and it closes on them.
 */
const RING = `
uniform float ringSize;
const float OPEN = 0.24;
vec2 ringMiddle() {
  vec2 rest = vec2((box.x + box.z) * 0.5, mix(0.5, (box.y + box.w) * 0.5, 0.25));
  return mix(spot.xy, rest, over(0.05, OPEN));
}
float closing() { return pow(over(0.6, 0.97), 1.4); }
float ringRadius() { return mix(spot.z * over(0.0, 0.02), ringSize, over(0.03, OPEN)) * (1.0 - closing()); }`;

export const PORTAL_SCENE = `${STAGE}
in vec2 uv; out vec4 color;
${RING}
uniform int place; // 0 Everest, 1 Mirror Dimension, 2 Dark Dimension
uniform float sparks;

uniform sampler2D vista;
vec3 everest(vec2 p) {
  vec3 view = texture(vista, clamp(p * 0.80 + vec2(0.5, 0.47), 0.0, 1.0)).rgb;
  for (int i = 0; i < 3; i++) { // snow on the wind
    float scale = 11.0 + float(i) * 8.0;
    vec2 q = p * scale + vec2(clock * (5.0 + float(i) * 2.0), clock * 2.0 + sin(clock + p.x * 4.0) * 0.4);
    vec2 cell = floor(q);
    float flake = length((fract(q) - vec2(hash(cell), hash(cell + 9.0)) * 0.6 - 0.2) * vec2(0.55, 1.0));
    view += smoothstep(0.075, 0.0, flake) * step(0.72, hash(cell + 3.0)) * 0.6;
  }
  return view;
}
vec3 mirrorDimension(vec2 p) {
  float turn = atan(p.y, p.x) + clock * 0.12, away = length(p);
  float fold = 6.2832 / 8.0;
  float side = abs(mod(turn, fold) - fold * 0.5);
  vec2 q = vec2(cos(side), sin(side)) * away;
  for (int i = 0; i < 2; i++) { q = abs(q * 1.35 - vec2(0.22, 0.1)); q = mat2(0.86, -0.5, 0.5, 0.86) * q; }
  vec2 at = fract(vec2(q.x / aspect + 0.3, q.y + 0.25) * 0.5) * 2.0;
  at = 1.0 - abs(1.0 - at);
  vec3 view = vec3(roomAt(at + 0.004).r, roomAt(at).g, roomAt(clamp(at - 0.004, 0.0, 1.0)).b);
  float edge = min(abs(side), abs(side - fold * 0.5)) * away;
  return view * vec3(0.82, 0.95, 1.12) * (0.75 + 0.5 * noise(floor(q * 9.0))) + vec3(0.8, 0.92, 1.0) * smoothstep(0.006, 0.0, edge) * 0.45;
}
vec3 darkDimension(vec2 p) {
  vec2 q = p * 2.2 + vec2(clock * 0.06, 0.0);
  vec2 warp = vec2(fbm(q + clock * 0.09), fbm(q + 5.2 - clock * 0.07));
  float cloud = fbm(q + warp * 2.4), vein = pow(1.0 - abs(fbm(q * 1.7 + warp * 3.0) * 2.0 - 1.0), 9.0);
  vec3 view = mix(vec3(0.05, 0.01, 0.13), vec3(0.42, 0.08, 0.62), smoothstep(0.3, 0.8, cloud));
  view = mix(view, vec3(0.05, 0.42, 0.62), smoothstep(0.55, 0.9, warp.x) * 0.7);
  view += vec3(1.0, 0.25, 0.75) * vein * 0.8;
  for (int i = 0; i < 4; i++) {
    vec2 at = vec2(sin(float(i) * 2.4 + clock * 0.13) * 0.36, cos(float(i) * 1.7 + clock * 0.1) * 0.3);
    float ball = length(p - at) / (0.05 + 0.03 * float(i % 2));
    if (ball < 1.0) view = mix(vec3(0.02, 0.0, 0.05), vec3(0.65, 0.2, 0.95), pow(ball, 3.0)) + noise(p * 40.0) * 0.06;
  }
  return view;
}

void main() {
  vec2 p = toPlace(uv);
  vec2 middle = ringMiddle();
  float radius = ringRadius(), shut = closing();
  vec2 q = p - middle;
  float away = length(q), turn = atan(q.y, q.x);
  // The edge licks and flickers like a grinder's sparks.
  float lick = (noise(vec2(turn * 9.0 + clock * 7.0, clock * 4.0)) - 0.5) * 0.02 + (noise(vec2(turn * 31.0 - clock * 16.0, clock * 9.0)) - 0.5) * 0.012;
  float edge = away - radius - lick * smoothstep(0.0, 0.2, radius);
  float inside = smoothstep(0.004, -0.004, edge) * step(0.004, radius);

  vec3 result = behindAt(uv);
  // Everything beyond the ring shrinks with it as it closes.
  float zoom = max(0.02, 1.0 - shut);
  vec2 beyond = middle + q / zoom;
  if (inside > 0.0) {
    vec2 v = (beyond - middle) * 0.86;
    vec3 view = place == 0 ? everest(v) : place == 1 ? mirrorDimension(v) : darkDimension(v);
    view *= 1.0 - 0.35 * smoothstep(0.7, 1.0, away / max(radius, 0.001));
    result = mix(result, view, inside);
  }
  // Step back: smaller, anchored at the feet so that the cut at the bottom of the picture never shows.
  float back = over(0.2, 0.54);
  float size = mix(1.0, 0.58, back);
  vec2 feet = vec2((box.x + box.z) * 0.5, box.y);
  vec2 stand = vec2(middle.x, mix(box.y, middle.y - ringSize * 0.9, back));
  vec4 person = personAt(feet + (mix(p, beyond, step(0.5, inside)) - mix(feet, stand, over(0.05, 0.4))) / size);
  vec3 haze = place == 0 ? vec3(0.75, 0.80, 0.9) : place == 1 ? vec3(0.55, 0.62, 0.72) : vec3(0.35, 0.1, 0.5);
  vec3 far = mix(person.rgb, haze, back * 0.16);
  float ringLight = exp(-abs(edge) * 7.0) * (0.55 + 0.45 * noise(vec2(clock * 13.0, 1.0))) * step(0.004, radius);
  far += dye * person.rgb * ringLight * 1.1;
  float outside = (1.0 - inside) * (1.0 - smoothstep(0.0, 0.25, over(0.36, 0.56) * 1.25 - fbm(p * 14.0) * 0.4));
  result = mix(result, far, person.a * max(inside, outside));

  result += result * dye * exp(-abs(edge) * 5.0) * 0.38 * step(0.004, radius) * (1.0 - inside * 0.5);
  float thread = noise(vec2(turn * 40.0 + clock * 26.0, away * 50.0)) * noise(vec2(turn * 17.0 - clock * 11.0, 3.0));
  float core = exp(-abs(edge) * mix(230.0, 130.0, sparks)) * (0.7 + thread * 1.4);
  float fringe = exp(-abs(edge) * 34.0) * (0.12 + thread * 1.5) * (0.4 + sparks);
  float lit = step(0.004, radius) * smoothstep(1.0, 0.97, progress);
  result += (mix(dye, vec3(1.0, 0.93, 0.72), 0.72) * core * 1.5 + dye * fringe) * lit;
  // The last pop as it snaps shut.
  result += mix(dye, vec3(1.0), 0.5) * exp(-away * away * 260.0) * over(0.9, 0.955) * (1.0 - over(0.955, 1.0)) * 1.6;
  color = vec4(result, 1.0);
}`;

/** The glowing line behind the finger, added on top of whatever is there. */
export const TRAIL_POINTS = 40;
export const TRAIL_SCENE = `${STAGE}
in vec2 uv; out vec4 color;
uniform vec3 path[${TRAIL_POINTS}]; // x, y, time
uniform float pathCount; uniform float strength;
uniform float fades; // how fast it cools
uniform float thick;
void main() {
  vec2 p = toPlace(uv);
  float core = 0.0, halo = 0.0;
  for (int i = 1; i < int(pathCount); i++) {
    vec2 a = path[i - 1].xy, ab = path[i].xy - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    float off = distance(p, a + ab * t);
    if (off > 0.12) continue;
    float age = clock - path[i].z;
    float fresh = exp(-age * fades) * smoothstep(1.0, 0.75, age * fades * 0.27);
    off += (noise(p * 60.0 + clock * 20.0) - 0.5) * 0.007;
    core = max(core, exp(-abs(off) * 260.0 / mix(1.0, thick, fresh)) * fresh);
    halo = max(halo, exp(-abs(off) * 34.0 / thick) * fresh);
  }
  vec3 result = (mix(dye, vec3(1.0, 0.93, 0.72), 0.7) * core * 1.6 + dye * halo * (0.35 + 0.3 * noise(p * 45.0 - clock * 14.0)) + texture(live, uv).rgb * dye * halo * 0.5) * strength;
  color = vec4(result, 1.0);
}`;

/**
 * Sparks as short streaks. Nothing is remembered between frames: each spark works out its own birth
 * and flight from the clock. `source` 0 flies off the ring, 1 off the drawn line, 2 rises as embers.
 */
export const SPARK_VERTEX = `${STAGE}
${RING}
uniform int source; uniform float strength;
uniform vec3 path[${TRAIL_POINTS}]; uniform float pathCount;
out vec4 tint; out vec2 along;
void main() {
  vec2 corner = vec2[6](vec2(0, -1), vec2(1, -1), vec2(0, 1), vec2(0, 1), vec2(1, -1), vec2(1, 1))[gl_VertexID];
  float id = float(gl_InstanceID);
  float a = hash(vec2(id, 1.7)), b = hash(vec2(id, 5.3));
  float life = source == 2 ? 0.7 + a * 1.1 : 0.22 + a * a * 0.75;
  float beat = clock / life + b * 9.0;
  float age = fract(beat) * life;
  float cycle = floor(beat);
  vec2 from, speed; float power = strength; float pull = source == 2 ? 0.10 : -1.1;
  float c = hash(vec2(id, cycle + 0.37)), d = hash(vec2(cycle, id + 0.71)), e = hash(vec2(id + 3.3, cycle));
  if (source == 0) {
    float radius = ringRadius();
    float turn = c * 6.2832;
    vec2 outward = vec2(cos(turn), sin(turn));
    from = ringMiddle() + outward * radius;
    // Thrown along the spin of the ring and a little outwards.
    speed = (vec2(outward.y, -outward.x) * (0.35 + d * 0.95) + outward * (e * 0.62 - 0.1)) * (0.5 + radius);
    power *= step(0.004, radius) * smoothstep(1.0, 0.95, progress);
  } else if (source == 1) {
    int i = gl_InstanceID % max(1, int(pathCount));
    vec3 point = path[i];
    // Seeded by the moment the finger passed, so sparks stay themselves as the line grows.
    float seed = fract(point.z * 7.13) * 91.0;
    c = hash(vec2(id, seed)); d = hash(vec2(seed, id + 2.0)); e = hash(vec2(id + 4.0, seed + 1.0));
    life = 0.25 + d * 0.6;
    age = clock - point.z - c * 0.12;
    from = point.xy;
    vec2 travel = i > 0 ? point.xy - path[i - 1].xy : vec2(0.001, 0.0);
    speed = normalize(travel + 1e-5) * (0.1 + d * 0.6) + vec2(e - 0.5, c - 0.35) * 0.75;
  } else {
    float middle = (box.x + box.z) * 0.5, wide = (box.z - box.x) * 0.5 + 0.08;
    from = vec2(middle + (c * 2.0 - 1.0) * wide, box.y + d * 0.45 * over(0.0, 0.3));
    speed = vec2(sin(clock * 3.0 + id) * 0.09, 0.35 + e * 0.75);
    power *= over(0.02, 0.2) * (1.0 - over(0.8, 1.0));
  }
  float spent = age / life;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); tint = vec4(0.0); along = vec2(0.0);
  if (age < 0.0 || spent >= 1.0 || power <= 0.0) return;
  vec2 at = from + speed * age + vec2(source == 2 ? sin(age * 7.0 + id) * 0.02 : 0.0, 0.5 * pull * age * age);
  vec2 heading = speed + vec2(0.0, pull * age);
  vec2 ahead = normalize(heading + 1e-5), across = vec2(-ahead.y, ahead.x);
  float streak = source == 2 ? 0.010 + e * 0.014 : length(heading) * 0.028 + 0.003;
  float width = (source == 2 ? 0.0013 : 0.0014) * (0.7 + b);
  vec2 place = at - ahead * streak * (1.0 - corner.x) + across * corner.y * width * 2.0;
  gl_Position = vec4(toUv(place) * 2.0 - 1.0, 0.0, 1.0);
  vec3 hot = mix(dye, vec3(1.0, 0.95, 0.8), 0.75);
  tint = vec4(mix(hot, dye * vec3(1.0, 0.72, 0.6), smoothstep(0.0, 0.7, spent)), (1.0 - spent * spent) * power);
  along = vec2(corner.x, corner.y);
}`;

export const SPARK_FRAGMENT = `#version 300 es
precision highp float;
in vec4 tint; in vec2 along; out vec4 color;
void main() { color = vec4(tint.rgb * tint.a * smoothstep(1.0, 0.1, abs(along.y)) * (0.25 + along.x), 1.0); }`;
