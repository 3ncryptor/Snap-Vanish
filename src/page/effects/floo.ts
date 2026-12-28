import { STAGE } from './common';

/** The flames start to die at this share of the vanish, and the powder begins to settle. */
export const SETTLES_AT = 0.62;
/** How long powder hangs in the air from then on. */
export const SETTLE_SECONDS = 7;

/** Powder that the flames threw up, hanging low over the floor and thinning out. `after` counts seconds from SETTLES_AT. */
const HAZE = `
uniform float after; uniform float powder;
vec4 hazeAt(vec2 p) {
  if (after <= 0.0 || powder <= 0.0) return vec4(0.0);
  float middle = (box.x + box.z) * 0.5, half_ = (box.z - box.x) * 0.5;
  float left = smoothstep(0.0, 0.9, after) * (1.0 - smoothstep(2.6, ${SETTLE_SECONDS.toFixed(1)}, after));
  vec2 q = vec2(p.x - middle, p.y - box.y);
  float wide = half_ + 0.16 + after * 0.11;
  float tall = mix(0.75, 0.22, smoothstep(0.0, 5.0, after));
  float drift = fbm(vec2(q.x * 3.1 + after * 0.13, q.y * 4.4 + after * 0.22));
  float curl = fbm(vec2(q.x * 6.5 - after * 0.2 + drift * 3.0, q.y * 8.0 + after * 0.34));
  float body = exp(-pow(abs(q.x) / wide, 2.6)) * exp(-pow(max(0.0, q.y) / tall, 1.6)) * smoothstep(0.34, 0.74, drift * 0.55 + curl * 0.5 + 0.06);
  float glow = exp(-dot(q * vec2(1.6, 4.5), q * vec2(1.6, 4.5)) * 9.0) * exp(-after * 0.45);
  vec3 tint = mix(dye * 0.62 + 0.17, vec3(0.50, 0.57, 0.50), smoothstep(1.5, 6.0, after));
  return vec4(tint * (0.72 + curl * 0.6) + dye * glow, clamp((body * 0.95 + glow * 0.5) * left * mix(0.4, 1.3, powder), 0.0, 0.9));
}`;

/** Harry Potter's Floo network: green flames roar up around the person, who spins away inside them. */
export const FLOO_SCENE = `${STAGE}
in vec2 uv; out vec4 color;
${HAZE}
uniform float height; uniform bool spins; uniform float elapsed;
float flameAt(vec2 p, float reach, float middle, float wide) {
  float up = max(0.0, p.y - box.y) / max(reach, 0.001);
  vec2 q = vec2((p.x - middle) * 3.4, (p.y - box.y) * 2.0);
  float warp = fbm(q * 1.3 + vec2(0.0, -clock * 1.6)) - 0.5;
  float tongues = fbm(vec2(q.x * 1.5 + warp * 1.7, q.y * 0.9 - clock * 3.2));
  float licks = 1.0 - abs(fbm(vec2(q.x * 3.4 + warp * 3.2, q.y * 1.5 - clock * 4.6)) * 2.0 - 1.0);
  float fine = fbm(vec2(q.x * 9.0 + warp * 5.0, q.y * 3.6 - clock * 7.5));
  float narrow = 1.0 - abs(p.x - middle) / (wide * mix(1.12, 0.45, smoothstep(0.1, 1.1, up)));
  return min(smoothstep(-0.05, 0.5, narrow), 1.0) * 0.78 + min(0.0, narrow) * 3.0
    + (tongues - 0.5) * 1.25 + (licks - 0.72) * 0.75 + (fine - 0.5) * 0.5 - up * up * 0.72 - 0.10;
}
void main() {
  vec2 p = toPlace(uv);
  float centre = (box.x + box.z) * 0.5;
  float middle = mix(spot.x, centre, over(0.03, 0.22));
  float rise = over(0.0, 0.3), fall = over(0.62, 1.0);
  float tall = (box.w - box.y) * mix(1.0, 1.75, height) + 0.12;
  float reach = tall * rise * (1.0 - fall) + 0.02;
  float wide = mix(0.12, (box.z - box.x) * 0.5 + 0.2, over(0.02, 0.28)) * mix(1.0, 0.75, fall);
  float burning = smoothstep(0.0, 0.03, progress) * smoothstep(1.0, 0.93, progress);
  float fire = flameAt(p, reach, middle, wide) * step(box.y - 0.01, p.y);

  // Flames bend the light behind them.
  vec2 shimmer = vec2(noise(p * 13.0 - vec2(0.0, clock * 6.0)) - 0.5, 0.0) * 0.010 * smoothstep(-0.35, 0.3, fire) * burning;
  vec3 result = behindAt(clamp(uv + shimmer, 0.0, 1.0));
  float flicker = 0.78 + 0.22 * noise(vec2(clock * 11.0, 2.0));
  float glow = exp(-distance(p, vec2(middle, box.y + reach * 0.4)) * 2.1) * rise * (1.0 - fall) * flicker;
  result = result * (1.0 - glow * 0.3) + (result * 1.3 + 0.05) * dye * glow;

  // Spinning is the picture turning edge on and round again, faster and faster, and being drawn upwards.
  float going = over(0.2, 0.6);
  float turn = spins ? cos(going * going * 18.85) : 1.0;
  float thin = max(0.06, abs(turn)) * sign(turn + 1e-4) * mix(1.0, spins ? 0.45 : 0.92, going);
  float stretch = mix(1.0, spins ? 1.3 : 1.0, going);
  vec2 source = vec2(centre + (p.x - centre + (noise(vec2(p.y * 9.0 - clock * 9.0, 4.0)) - 0.5) * 0.07 * going) / thin, box.y + (p.y - box.y) / stretch);
  vec4 person = personAt(source);
  float light = dot(person.rgb, vec3(0.3, 0.59, 0.11));
  vec3 lit = mix(person.rgb * (1.0 + dye * glow * 1.2), dye * (light * 1.5 + 0.12), smoothstep(0.08, 0.5, progress) * 0.85);
  lit *= mix(1.0, 0.55 + 0.45 * abs(turn), going);
  float burnt = over(0.28, 0.62) * 1.5 - (p.y - box.y) / max(0.1, box.w - box.y) * 0.5 - fbm(p * 11.0 + vec2(0.0, -clock * 2.0)) * 0.35;
  result = mix(result, lit, person.a * (1.0 - smoothstep(0.0, 0.14, burnt)));

  float body = smoothstep(0.0, 0.16, fire) * burning;
  float low = 1.0 - smoothstep(0.0, 0.75, (p.y - box.y) / max(reach, 0.001));
  float heat = fire + low * 0.22 - 0.06;
  float hot = smoothstep(0.36, 0.78, heat);
  // From deep emerald at the edges, through the powder's colour, to pale at the heart.
  vec3 flame = mix(dye * dye * 0.30, dye * 0.95, smoothstep(0.04, 0.40, heat));
  flame = mix(flame, mix(dye, vec3(0.94, 1.0, 0.70), 0.70), hot);
  flame += vec3(0.30, 0.22, 0.24) * smoothstep(0.7, 1.05, heat);
  float cover = body * mix(0.62, 0.95, max(hot, over(0.18, 0.4) * (1.0 - over(0.62, 0.9)) * 0.85));
  result = mix(result, flame, cover) + dye * body * smoothstep(0.25, 0.0, fire) * 0.18;
  vec4 haze = hazeAt(p);
  result = mix(result, haze.rgb, haze.a);
  // The handful of powder: a cloud that falls from the hand, hits the floor, and rolls outwards.
  float fallen = smoothstep(0.0, 0.32, elapsed), rolled = smoothstep(0.2, 1.1, elapsed);
  vec2 lands = vec2(spot.x, mix(spot.y, box.y + 0.05, fallen));
  vec2 cloud = (p - lands) / vec2(0.075 + rolled * 0.42, 0.10 + (1.0 - fallen) * 0.08 + rolled * 0.10);
  float puff = fbm(p * 11.0 - vec2(0.0, elapsed * 1.6)) * 0.9 + fbm(p * 27.0 + elapsed) * 0.4;
  float dusty = smoothstep(1.25, 0.2, length(cloud) + puff * 0.95 - 0.35) * smoothstep(0.0, 0.05, elapsed) * (1.0 - smoothstep(0.55, 1.5, elapsed)) * mix(0.4, 1.0, powder);
  result = mix(result, dye * 0.72 + 0.16 + puff * 0.14, dusty * 0.82);
  float flash = smoothstep(0.12, 0.24, elapsed) * (1.0 - smoothstep(0.24, 0.6, elapsed));
  result += dye * flash * exp(-distance(p, vec2(spot.x, box.y)) * 6.0) * 0.9;
  color = vec4(result, 1.0);
}`;


/** The empty room while the powder settles. */
export const FLOO_AFTER = `${STAGE}
in vec2 uv; out vec4 color;
${HAZE}
void main() {
  vec4 haze = hazeAt(toPlace(uv));
  color = vec4(mix(roomAt(uv), haze.rgb, haze.a), 1.0);
}`;

/**
 * Grains of Floo powder. The first ones fall from the hand and bounce off the floor. The rest are
 * what the flames threw up: they hang, glint, and sink slowly after the person has gone.
 */
export const POWDER_VERTEX = `${STAGE}
uniform float elapsed; uniform float after; uniform bool settles;
out vec4 tint; out vec2 corner;
void main() {
  corner = vec2[6](vec2(-1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1))[gl_VertexID];
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); tint = vec4(0.0);
  float id = float(gl_InstanceID);
  float a = hash(vec2(id, 1.3)), b = hash(vec2(id, 4.1)), c = hash(vec2(id, 7.7)), d = hash(vec2(id, 11.9)), e = hash(vec2(id, 17.3));
  vec2 at; float shown, size; vec3 shade;
  float floor_ = box.y + e * e * 0.05;
  if (!settles) {
    // Poured along the throw, so the first grains start higher than the last.
    float age = elapsed - a * 0.16;
    if (age < 0.0) return;
    vec2 from = spot.xy + vec2((b - 0.5) * 0.09, (1.0 - a) * 0.16 + (c - 0.5) * 0.05);
    vec2 speed = vec2((b - 0.5) * 0.5, -0.45 - d * 0.7);
    float lands = (speed.y + sqrt(max(0.0, speed.y * speed.y + 5.2 * max(0.0, from.y - floor_)))) / 2.6;
    if (age < lands) at = from + speed * age - vec2(0.0, 1.3 * age * age);
    else {
      float since = age - lands;
      vec2 kick = vec2((b - 0.5) * 1.9, 0.18 + c * c * 0.75);
      at = vec2(from.x + speed.x * lands, floor_) + kick * (1.0 - exp(-since * 2.6)) / 2.6 - vec2(0.0, 0.12 * since * since);
    }
    shown = 1.0 - smoothstep(0.8 + d * 0.5, 1.4 + d * 0.9, age);
    size = 0.0016 + d * 0.0026;
    shade = mix(dye, vec3(0.92, 1.0, 0.85), c * 0.45);
  } else {
    float age = after - a * 1.1;
    if (age < 0.0) return;
    float half_ = (box.z - box.x) * 0.5 + 0.14;
    vec2 from = vec2((box.x + box.z) * 0.5 + (b * 2.0 - 1.0) * half_, box.y + 0.05 + c * (box.w - box.y) * 1.05);
    float sink = 0.04 + d * 0.11;
    float lift = 0.10 * (1.0 - exp(-age * 2.0));
    at = from + vec2(sin(age * (0.8 + e) + id) * 0.035 + (b - 0.5) * age * 0.07, lift - sink * age - sin(age * 1.7 + id * 2.0) * 0.008);
    float rests = step(at.y, floor_);
    at.y = max(at.y, floor_);
    float life = 4.2 + e * (${SETTLE_SECONDS.toFixed(1)} - 5.4);
    shown = smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(life * 0.7, life, age)) * mix(1.0, 0.75, rests);
    size = 0.0015 + d * d * 0.0036;
    float glint = pow(0.5 + 0.5 * sin(age * (5.0 + e * 9.0) + id), 6.0);
    shade = mix(mix(dye, vec3(0.55, 0.64, 0.55), smoothstep(1.5, 6.0, age) * 0.6), vec3(0.90, 1.0, 0.82), glint * 0.75);
    shown *= 0.72 + glint * 0.28;
  }
  if (shown <= 0.0) return;
  gl_Position = vec4(toUv(at + corner * size) * 2.0 - 1.0, 0.0, 1.0);
  tint = vec4(shade, shown);
}`;

export const POWDER_FRAGMENT = `#version 300 es
precision highp float;
in vec4 tint; in vec2 corner; out vec4 color;
void main() { color = vec4(tint.rgb, tint.a * smoothstep(1.0, 0.35, length(corner))); }`;
