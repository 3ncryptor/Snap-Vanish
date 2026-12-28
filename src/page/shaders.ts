export const QUAD_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

export const HEADER = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

export const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.29 + noise(p * 4.3 + 1.7) * 0.16;
}`;

/**
 * How far a spot has dissolved: 0 or less is still solid, 1 has blown away. `sweep` points to the side
 * that goes first. With the wind, dust streams off the body instead of across it.
 */
const AGE = `
uniform float progress;
uniform float aspect;
uniform vec2 wind;
uniform vec2 sweep;
uniform vec2 extent;
uniform vec2 middle;
uniform int startMode; // 0 follows sweep, 1 goes from the middle out, 2 goes everywhere at once
uniform float cell;
uniform vec2 size;
const float SPREAD = 0.68;
float ageAt(vec2 at) {
  vec2 p = vec2(at.x * aspect, at.y);
  float reach = max(0.05, extent.y - extent.x);
  float along = (dot(p, sweep) - extent.x) / reach;
  if (startMode == 1) along = 1.0 - distance(p, middle) / reach;
  if (startMode == 2) along = 1.35 - fbm(p * 4.0 + 3.0) * 1.7;
  float grain = hash(floor(at * size / cell));
  float start = clamp((1.0 - along) * 0.86 + (fbm(p * 7.0) - 0.45) * 0.42 + grain * 0.1, 0.0, 1.0);
  return (progress - start * SPREAD) / (1.0 - SPREAD);
}`;

export const ROOM = `
uniform sampler2D plate;
uniform sampler2D fillImage;
vec3 roomAt(vec2 at) {
  // Read exact pixels: smoothing would mix in the black of spots never seen and leave an outline.
  ivec2 last = textureSize(plate, 0) - 1;
  vec4 seen = texelFetch(plate, clamp(ivec2(at * vec2(last + 1)), ivec2(0), last), 0);
  return seen.a > 0.97 ? seen.rgb : texture(fillImage, at).rgb;
}`;

/** Copies background the camera can see into the plate. Alpha counts how sure we are of each spot. */
export const LEARN = `${HEADER}
in vec2 uv; out vec4 color;
uniform sampler2D plate; uniform sampler2D live; uniform sampler2D mask;
uniform float rate; uniform float confidence; uniform float tolerance;
void main() {
  vec4 old = texture(plate, uv);
  float visible = 1.0 - smoothstep(0.2, 0.4, texture(mask, uv).g);
  if (visible < 0.99) { color = old; return; }
  vec3 now = texture(live, uv).rgb;
  vec3 change = abs(now - old.rgb);
  if (max(change.r, max(change.g, change.b)) > tolerance) { color = old; return; }
  color = vec4(mix(old.rgb, now, max(rate, 1.0 - old.a)), min(1.0, old.a + confidence));
}`;

export const COPY = `${HEADER}
in vec2 uv; out vec4 color;
uniform sampler2D source;
void main() { color = texture(source, uv); }`;

/** The plate with rows from the top, and alpha 1 only where the room is known. */
export const EXPORT_PLATE = `${HEADER}
in vec2 uv; out vec4 color;
uniform sampler2D plate;
void main() {
  vec4 seen = texture(plate, vec2(uv.x, 1.0 - uv.y));
  color = vec4(seen.rgb, step(0.97, seen.a));
}`;

/** How far the visible room is from the plate. Large values mean the camera moved. */
export const COMPARE = `${HEADER}
in vec2 uv; out vec4 color;
uniform sampler2D plate; uniform sampler2D live; uniform sampler2D mask;
void main() {
  vec4 seen = texture(plate, uv);
  float valid = step(0.97, seen.a) * step(texture(mask, uv).g, 0.2);
  color = vec4(abs(seen.rgb - texture(live, uv).rgb) * valid, valid);
}`;

export const ROOM_ONLY = `${HEADER}
in vec2 uv; out vec4 color;
${NOISE}${ROOM}
uniform float seed; uniform float grain;
void main() {
  // Sensor noise, so the empty room does not look like a frozen picture.
  float speck = hash(gl_FragCoord.xy + seed * 61.7) + hash(gl_FragCoord.yx + seed * 17.3) - 1.0;
  color = vec4(roomAt(uv) + speck * grain, 1.0);
}`;

/** Saves the colour each spot of the person has when it turns to dust. */
export const EMIT = `${HEADER}
in vec2 uv; out vec4 color;
${NOISE}${AGE}
uniform sampler2D live; uniform sampler2D mask; uniform bool returning;
void main() {
  if (!returning && ageAt(uv) > 0.0) discard;
  color = vec4(texture(live, uv).rgb, smoothstep(0.35, 0.75, texture(mask, uv).r));
}`;

export const SCENE = `${HEADER}
in vec2 uv; out vec4 color;
${NOISE}${AGE}${ROOM}
uniform vec3 dye; uniform float glow;
uniform sampler2D live; uniform sampler2D mask;
void main() {
  vec3 camera = texture(live, uv).rgb;
  vec2 person = texture(mask, uv).rg;
  float hidden = max(smoothstep(0.2, 0.5, person.g) * smoothstep(0.0, 0.04, progress), smoothstep(0.1, 0.95, progress));
  vec3 behind = mix(camera, roomAt(uv), hidden);
  float age = ageAt(uv);
  float solid = age <= 0.0 ? smoothstep(0.35, 0.75, person.r) : 0.0;
  // The body burns along the edge where it is about to crumble.
  float burn = smoothstep(-0.22, 0.0, age) * smoothstep(0.0, 0.06, progress) * glow;
  vec3 body = mix(camera, dye * 1.15, burn * 0.75) + dye * burn * burn * 0.35;
  color = vec4(mix(behind, body, solid), 1.0);
}`;

export const DUST_VERTEX = `${HEADER}
${NOISE}${AGE}
uniform sampler2D emitted; uniform ivec2 grid;
uniform float force; uniform float swirling; uniform float glow; uniform vec3 dye; uniform float dyeAmount;
out vec4 tint; flat out float roundness;
vec2 swirl(vec2 p) {
  const float e = 0.08;
  float n = fbm(p), dx = fbm(p + vec2(e, 0)) - n, dy = fbm(p + vec2(0, e)) - n;
  return vec2(dy, -dx) / e;
}
void main() {
  ivec2 spot = ivec2(gl_VertexID % grid.x, gl_VertexID / grid.x);
  vec2 at = (vec2(spot) + 0.5) * cell / size;
  vec4 source = textureLod(emitted, at, 0.0);
  float age = ageAt(at);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  tint = vec4(0.0); roundness = 0.0;
  if (source.a < 0.2 || age <= 0.0 || age >= 1.0) return;

  float speed = hash(vec2(spot) + 3.1), drift = hash(vec2(spot) + 9.7) - 0.5;
  vec2 p = vec2(at.x * aspect, at.y);
  vec2 across = vec2(-wind.y, wind.x);
  float blow = (age * age * 0.62 + age * 0.12) * force;
  p += wind * blow * (0.45 + speed * 0.9);
  p += across * drift * age * age * 0.22 * (0.4 + force * 0.6);
  // From the middle out, grains also fly away from the middle.
  if (startMode == 1) p += normalize(vec2(at.x * aspect, at.y) - middle + 1e-4) * blow * (0.5 + speed * 0.6);
  p += swirl(p * 2.6 + wind * age * 0.8) * age * 0.075 * swirling;
  gl_Position = vec4(vec2(p.x / aspect, p.y) * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = cell * mix(1.35, 0.7, smoothstep(0.0, 0.8, age)) * (0.8 + speed * 0.5);

  float light = dot(source.rgb, vec3(0.299, 0.587, 0.114));
  float flicker = 0.75 + 0.25 * sin(age * 40.0 + speed * 60.0);
  vec3 dyed = dye * (light * mix(0.72, 0.9, glow) + glow * 0.75 * flicker);
  vec3 bright = source.rgb * (1.0 + glow * 0.8 * flicker);
  float turned = smoothstep(0.02, mix(0.65, 0.2, glow), age) * mix(0.65, 0.95, glow);
  tint = vec4(mix(bright, dyed, turned * dyeAmount), source.a * (1.0 - smoothstep(0.6, 1.0, age)));
  roundness = smoothstep(0.05, 0.25, age);
}`;

export const DUST_FRAGMENT = `${HEADER}
in vec4 tint; flat in float roundness; out vec4 color;
void main() {
  float edge = length(gl_PointCoord - 0.5);
  if (edge > mix(0.75, 0.5, roundness)) discard;
  color = tint;
}`;
