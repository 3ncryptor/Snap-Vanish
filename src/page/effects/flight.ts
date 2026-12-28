import { STAGE } from './common';

/**
 * Flying above the clouds with Everest ahead. The person stays where they are and leans into the
 * turns, while the world behind them moves with their hands.
 */
export const FLIGHT_SCENE = `${STAGE}
in vec2 uv; out vec4 color;
uniform sampler2D vista;
uniform float amount; uniform float bank; uniform float climb; uniform float heading; uniform float travelled;
vec2 turned(vec2 p, float by) { return vec2(cos(by) * p.x - sin(by) * p.y, sin(by) * p.x + cos(by) * p.y); }
/** Clouds rushing past. x is how thick, y is how lit. */
vec2 puffs(vec2 q, int from, int to) {
  vec2 sum = vec2(0.0);
  for (int i = from; i < to; i++) {
    float id = float(i), way = travelled * (0.34 + 0.07 * hash(vec2(id, 3.0))) + hash(vec2(id, 8.0));
    float lap = floor(way), near = fract(way);
    float far = mix(3.2, 0.22, near);
    vec2 at = vec2(hash(vec2(id, lap)) - 0.5, hash(vec2(lap, id + 4.0)) - 0.62) * vec2(4.6, 2.2);
    at += normalize(at + 1e-3) * 0.55; // never straight through the face
    at.x -= bank * (1.0 - near) * 1.2; at.y -= climb * 0.5;
    vec2 d = (q - at / far) * far;
    float round_ = length(d * vec2(0.62, 1.15));
    if (round_ > 1.1) continue;
    float body = fbm(d * 2.6 + id * 9.0) * 0.75 + fbm(d * 6.5 + id) * 0.35;
    float thick = smoothstep(0.05, 0.75, body - round_ * 0.72 + 0.10) * smoothstep(0.0, 0.22, near) * smoothstep(1.0, 0.78, near);
    float lit = clamp(0.62 + d.y * 0.5 + d.x * 0.25 + (body - 0.5) * 0.7, 0.0, 1.0);
    sum = vec2(mix(sum.x, 1.0, thick), mix(sum.y, lit, thick));
  }
  return sum;
}
vec3 cloudColor(float lit) { return mix(vec3(0.50, 0.58, 0.76), vec3(1.0, 0.95, 0.89), lit); }
vec3 world(vec2 p) {
  vec2 q = turned(p - vec2(aspect * 0.5, 0.5), bank * 0.75);
  float horizon = -0.03 - climb * 0.20;
  float up = q.y - horizon;
  // The view swings with the turn. Folding it back at its edges keeps it endless.
  float across = q.x * 0.36 + heading * 0.16 + 0.40;
  across = abs(fract(across * 0.5) * 2.0 - 1.0);
  vec3 view = texture(vista, vec2(mix(0.02, 0.98, across), clamp(0.43 + up * 0.44, 0.02, 0.98))).rgb;
  view = mix(view, vec3(0.80, 0.86, 0.96), 0.16);
  // A sea of cloud below, running towards us.
  float crest = (fbm(vec2(q.x * 3.2 + heading * 0.6, 3.0)) - 0.5) * 0.05;
  if (up < 0.07) {
    float away = 0.20 / max(0.012, 0.075 - up + crest);
    vec2 g = vec2(q.x * away * 2.6 + heading * 2.4, away * 1.5 + travelled * 1.7);
    // Rounded tops: the folds of the noise become the dark creases between billows.
    float broad = fbm(g * 0.8), folds = abs(noise(g * 2.3 + broad * 2.0) * 2.0 - 1.0) * 0.62 + abs(noise(g * 5.1 + 4.0) * 2.0 - 1.0) * 0.26 + abs(noise(g * 10.7 + 9.0) * 2.0 - 1.0) * 0.12;
    float lean = abs(noise((g + vec2(0.10, 0.07)) * 2.3 + broad * 2.0) * 2.0 - 1.0) * 0.62;
    float body = broad * 0.75 + folds * 0.45;
    vec3 sea = cloudColor(clamp(0.30 + folds * 0.75 + (folds * 0.8 - lean) * 0.55, 0.0, 1.0));
    sea = mix(vec3(0.27, 0.39, 0.60), sea, smoothstep(0.30, 0.50, body)); // blue depths between the clouds
    sea = mix(sea, vec3(0.93, 0.89, 0.90), smoothstep(1.0, 5.0, away));
    view = mix(view, sea, smoothstep(0.045, -0.025, up - crest));
  }
  vec2 cloud = puffs(q, 0, 5);
  view = mix(view, cloudColor(cloud.y), cloud.x * 0.94);
  // Air streaking by at the edges.
  float ring = length(q), ray = atan(q.y, q.x);
  view += vec3(0.9, 0.95, 1.0) * pow(noise(vec2(ray * 42.0, log(ring + 0.05) * 1.6 - travelled * 7.0)), 13.0) * smoothstep(0.45, 1.05, ring) * 0.26;
  return view;
}
void main() {
  vec2 p = toPlace(uv);
  vec3 here = texture(live, uv).rgb;
  vec2 seen = texture(mask, uv).rg;
  vec3 room = mix(here, roomAt(uv), smoothstep(0.2, 0.5, seen.g) * smoothstep(0.0, 0.05, amount));

  // The sky opens around the person with a burning edge, the way his portals do.
  vec2 heart = vec2((box.x + box.z) * 0.5, mix(box.y, box.w, 0.55));
  float opens = amount * 1.75 - distance(p, heart) - (fbm(p * 5.0 + clock * 0.4) - 0.5) * 0.34;
  float sky = smoothstep(0.0, 0.025, opens);
  vec3 result = room;
  if (sky > 0.0) result = mix(room, world(p), sky);
  float ember = exp(-abs(opens) * 34.0) * (0.55 + noise(p * 40.0 + clock * 9.0) * 0.9) * smoothstep(0.0, 0.06, amount) * (1.0 - smoothstep(0.9, 1.0, amount));
  result += (mix(dye, vec3(1.0, 0.9, 0.7), 0.4) * ember) * 1.2;

  // They hover: a slow bob, and a lean into the turn. Below the picture there is always more of them.
  vec2 feet = vec2(heart.x, box.y - 0.25);
  vec2 q = turned(p - feet, bank * 0.32 * amount);
  q.y -= (sin(clock * 1.25) * 0.011 + climb * 0.022) * amount;
  q.x -= (sin(clock * 0.8) * 0.008 - bank * 0.05) * amount;
  vec2 source = feet + q;
  if (box.y < 0.04) source.y = max(source.y, 0.004);
  vec4 person = personAt(source);
  vec3 lit = person.rgb * mix(vec3(1.0), vec3(1.05, 1.02, 1.03), amount) + vec3(0.02, 0.025, 0.04) * amount;
  float rim = person.a * (1.0 - personAt(source + vec2(0.010, 0.008)).a);
  lit += vec3(1.0, 0.80, 0.58) * rim * 0.45 * amount;
  result = mix(result, lit, person.a);

  // Now and then a wisp passes in front.
  if (amount > 0.4) {
    vec2 wisp = puffs(turned(p - vec2(aspect * 0.5, 0.5), bank * 0.75) * 0.8, 5, 7);
    result = mix(result, cloudColor(wisp.y), wisp.x * 0.42 * smoothstep(0.4, 1.0, amount));
  }
  color = vec4(result, 1.0);
}`;
