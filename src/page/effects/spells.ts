import { HEADER, NOISE } from '../shaders';

const PLACE = `${HEADER}
${NOISE}
uniform float aspect; uniform float clock; uniform vec3 dye;
vec4 toScreen(vec2 p) { return vec4(vec2(p.x / aspect, p.y) * 2.0 - 1.0, 0.0, 1.0); }`;
const CORNERS = 'vec2[6](vec2(-1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1))[gl_VertexID]';

/** The Tao mandala Strange fights with: rings of script and turning squares, drawn in fire. */
export const SHIELD_VERTEX = `${PLACE}
uniform vec4 shield; // x, y, radius, strength
out vec2 at;
void main() {
  at = ${CORNERS} * 1.3;
  float opens = 0.55 + 0.45 * smoothstep(0.0, 1.0, shield.w);
  gl_Position = toScreen(shield.xy + at * shield.z * opens);
}`;
export const SHIELD_FRAGMENT = `${PLACE}
uniform vec4 shield;
in vec2 at; out vec4 color;
const float TAU = 6.2832;
float sharp; // how thin one dot of the picture is
float line(float d, float width) { return smoothstep(width + sharp, width, abs(d)); }
/** Outline of a regular shape with this many sides, turned by \`spin\`. */
float shape(float sides, float size, float spin, float width) {
  float turn = atan(at.y, at.x) + spin, piece = TAU / sides;
  float side = mod(turn, piece) - piece * 0.5;
  return line(cos(side) * length(at) - size * cos(piece * 0.5), width);
}
/** Strokes that look like writing around a ring. */
float script(float away, float turn, float inner, float outer, float count) {
  float high = (away - inner) / (outer - inner);
  if (high < 0.0 || high > 1.0) return 0.0;
  float cell = turn / TAU * count, id = floor(cell), x = fract(cell);
  float a = hash(vec2(id, count)), b = hash(vec2(id + 7.0, count)), c = hash(vec2(id + 13.0, count));
  float edge = sharp * 5.0;
  float up = smoothstep(0.10 + edge, 0.10, abs(x - 0.3 - a * 0.3)) * step(0.15, high) * step(high, 0.55 + b * 0.35);
  float bar = smoothstep(0.10 + edge, 0.10, abs(high - 0.25 - c * 0.5)) * step(0.15, x) * step(x, 0.85);
  float dot_ = smoothstep(0.16 + edge, 0.14, length(vec2(x - 0.7, high - 0.25 - a * 0.5)));
  return max(up, max(bar * step(0.3, b), dot_ * step(0.55, c)));
}
void main() {
  sharp = max(fwidth(at.x), 0.004);
  float away = length(at), turn = atan(at.y, at.x), strength = shield.w;
  // It is written in a sweep, from the top round.
  float drawn = smoothstep(0.0, 0.06, strength * 1.15 - fract(0.25 - turn / TAU));
  float lines = line(away - 0.985, 0.010) + line(away - 0.945, 0.004) + line(away - 0.80, 0.007) + line(away - 0.47, 0.006) + line(away - 0.43, 0.003) + line(away - 0.17, 0.006);
  lines += script(away, turn + clock * 0.35, 0.825, 0.925, 40.0) * 0.9;
  lines += (shape(4.0, 0.80, clock * 0.55, 0.006) + shape(4.0, 0.80, clock * 0.55 + TAU / 8.0, 0.006)) * step(away, 0.81);
  lines += (shape(4.0, 0.66, -clock * 0.8, 0.004) + shape(4.0, 0.66, -clock * 0.8 + TAU / 8.0, 0.004)) * step(away, 0.67);
  lines += script(away, turn - clock * 0.6, 0.49, 0.57, 26.0) * 0.6;
  lines += shape(3.0, 0.42, clock * 1.1, 0.005) + shape(3.0, 0.42, clock * 1.1 + TAU / 6.0, 0.005);
  float spoke = abs(mod(turn - clock * 0.3, TAU / 12.0) - TAU / 24.0) * away;
  lines += smoothstep(0.006 + sharp, 0.005, spoke) * step(0.18, away) * step(away, 0.43) * 0.6;
  float flicker = 0.72 + 0.45 * noise(at * 9.0 + vec2(clock * 5.0, -clock * 4.0));
  lines = min(lines, 1.4) * drawn * flicker;
  float bloom = (exp(-abs(away - 0.96) * 13.0) * 0.55 + exp(-abs(away - 0.80) * 16.0) * 0.25 + exp(-abs(away - 0.45) * 12.0) * 0.22 + smoothstep(1.0, 0.2, away) * 0.07) * drawn * flicker;
  float licks = pow(noise(vec2(turn * 13.0 + clock * 2.0, away * 9.0 - clock * 6.0)), 4.0) * smoothstep(0.93, 1.0, away) * smoothstep(1.24, 1.0, away) * 1.6 * drawn;
  float fade = smoothstep(0.0, 0.25, strength);
  vec3 fire = mix(dye, vec3(1.0, 0.90, 0.66), clamp(lines * 0.55, 0.0, 0.8)) * lines * 1.15 + dye * (bloom + licks);
  // Covering a little of what is behind keeps the lines readable in front of a bright wall.
  float cover = clamp(lines * 0.85 + bloom * 0.55 + licks * 0.4, 0.0, 0.92);
  color = vec4(fire, cover) * fade;
}`;

/** Butterflies, as the ones Strange turned a black hole into. They leave the hand and flutter off. */
export const BUTTERFLY_VERTEX = `${PLACE}
uniform vec3 burst; // x, y, and the time they were let go
uniform float lasts;
out vec2 wing; out vec3 tint; out float shown;
void main() {
  vec2 corner = ${CORNERS};
  float id = float(gl_InstanceID) + floor(burst.z * 7.0);
  float a = hash(vec2(id, 1.1)), b = hash(vec2(id, 5.7)), c = hash(vec2(id, 9.3)), d = hash(vec2(id, 14.9));
  float age = clock - burst.z - a * a * 0.55, life = lasts * (0.55 + d * 0.32);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); wing = corner; tint = vec3(0.0); shown = 0.0;
  if (age < 0.0 || age > life) return;
  float turn = 1.5708 + (b - 0.5) * 4.6;
  vec2 speed = vec2(cos(turn), sin(turn)) * (0.32 + c * 0.75);
  float beat = 9.0 + d * 7.0;
  float burstOut = (1.0 - exp(-age * 2.4)) / 2.4;
  // Butterflies never fly straight: each wing beat lifts them and they wander.
  vec2 wander = vec2(sin(age * (1.7 + a * 2.0) + id) * 0.075, sin(age * beat * 0.5) * 0.007 + age * (0.055 + b * 0.09)) * smoothstep(0.0, 0.8, age);
  vec2 at = burst.xy + speed * burstOut * 1.5 + wander;
  vec2 heading = speed * exp(-age * 2.4) + vec2(cos(age * (1.7 + a * 2.0) + id) * 0.14, 0.12);
  float lean = clamp(atan(heading.x, heading.y), -1.2, 1.2) + sin(age * 2.0 + id) * 0.2;
  float flap = 0.16 + 0.84 * abs(cos(age * beat));
  float size = (0.011 + c * c * 0.027) * smoothstep(0.0, 0.35, age);
  vec2 shape = vec2(corner.x * flap, corner.y);
  at += vec2(cos(lean) * shape.x + sin(lean) * shape.y, -sin(lean) * shape.x + cos(lean) * shape.y) * size;
  gl_Position = toScreen(at);
  shown = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(life * 0.72, life, age));
  tint = mix(vec3(0.08, 0.38, 0.95), vec3(0.32, 0.80, 1.0), d) * (0.75 + 0.5 * flap);
}`;
export const BUTTERFLY_FRAGMENT = `${HEADER}
in vec2 wing; in vec3 tint; in float shown; out vec4 color;
void main() {
  vec2 p = vec2(abs(wing.x), wing.y);
  // A large front wing, a rounder back wing, and a thin body.
  vec2 u = p - vec2(0.50, 0.34); u = vec2(u.x * 0.82 + u.y * 0.57, u.y * 0.82 - u.x * 0.57);
  float front = length(u / vec2(0.56, 0.33)) - 1.0;
  vec2 l = p - vec2(0.38, -0.36); l = vec2(l.x * 0.85 - l.y * 0.52, l.y * 0.85 + l.x * 0.52);
  float hind = length(l / vec2(0.42, 0.32)) - 1.0;
  float body = length(p / vec2(0.06, 0.48)) - 1.0;
  float edge = min(min(front, hind), body), soft = max(fwidth(edge), 0.02);
  float cover = smoothstep(soft, -soft, edge);
  if (cover <= 0.0) discard;
  float rim = smoothstep(-0.34, -0.05, min(front, hind));
  float veins = smoothstep(0.86, 1.0, abs(sin(atan(p.y + 0.02, p.x) * 9.0))) * 0.35;
  vec3 result = mix(tint * 1.15 + vec3(0.10, 0.16, 0.18) * (1.0 - length(p)), vec3(0.02, 0.05, 0.16), clamp(rim * 0.62 + veins * 0.8, 0.0, 1.0));
  result += vec3(0.75, 0.92, 1.0) * smoothstep(0.12, 0.06, length(p - vec2(0.78, 0.52))) * 0.8;
  if (body < 0.0) result = vec3(0.03, 0.04, 0.09);
  color = vec4(result, cover * shown);
}`;
