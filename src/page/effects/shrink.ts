import { STAGE } from './common';

/** Where the last speck of them is: above the bottom edge, so they never seem to slip out of the picture. */
const LANDING = `
vec2 landing() { return vec2((box.x + box.z) * 0.5, mix(box.y, box.w, 0.20)); }`;

/** Ant-Man's suit: a jolt, then smaller and smaller on the spot until there is nothing left to see. */
export const SHRINK_SCENE = `${STAGE}${LANDING}
in vec2 uv; out vec4 color;
uniform float shock;
void main() {
  vec2 p = toPlace(uv);
  vec2 heart = vec2((box.x + box.z) * 0.5, mix(box.y, box.w, 0.5));
  float reach = over(0.08, 0.5) * 1.5, away = distance(p, heart);
  float wave = exp(-pow((away - reach) * 13.0, 2.0)) * smoothstep(0.08, 0.13, progress) * (1.0 - over(0.3, 0.5)) * shock;
  vec2 push = normalize(p - heart + 1e-4) * wave * 0.045;
  vec2 at = clamp(uv - toUv(push), 0.0, 1.0);
  vec3 result = vec3(behindAt(clamp(at + toUv(push) * 0.35, 0.0, 1.0)).r, behindAt(at).g, behindAt(clamp(at - toUv(push) * 0.35, 0.0, 1.0)).b);
  // The air closes with a last small blink where they went.
  float blink = over(0.86, 0.90) * (1.0 - over(0.90, 1.0));
  float off = distance(p, landing());
  float ring = exp(-abs(off - over(0.87, 1.0) * 0.09) * 190.0) * 0.8;
  result += (dye * ring + mix(dye, vec3(1.0), 0.6) * exp(-off * 95.0)) * blink * (0.4 + shock * 0.5);
  color = vec4(result + dye * wave * 0.16, 1.0);
}`;

/** One image of the person at its own size. The after-images are earlier moments, drawn first. */
export const SHRINK_PERSON = `${STAGE}${LANDING}
in vec2 uv; out vec4 color;
uniform float lag; uniform float strength; uniform bool jolts;
const float SMALLEST = 0.0025; // less than two lines of the picture
float sizeAt(float t) {
  float jolt = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.08, 0.15, t));
  float down = clamp((t - 0.12) / 0.76, 0.0, 1.0);
  // Falling by the same share every moment is what makes it look like shrinking and not like leaving.
  if (jolts) { float beat = down * 5.0; down = (floor(beat) + smoothstep(0.0, 0.45, fract(beat))) / 5.0; }
  else down = pow(down, 1.45);
  return pow(SMALLEST, down) + jolt * 0.045;
}
void main() {
  vec2 p = toPlace(uv);
  float t = max(0.0, progress - lag);
  float size = sizeAt(t);
  vec2 feet = vec2((box.x + box.z) * 0.5, box.y);
  float shake = (hash(vec2(floor(clock * 40.0), 1.0)) - 0.5) * 0.014 * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.1, 0.17, t));
  float small = clamp(1.0 - size, 0.0, 1.0);
  vec2 stands = mix(feet, landing(), small * small * small);
  vec2 source = feet + (p - stands - vec2(shake, 0.0)) / size;
  // Someone cut off by the edge of the picture has no lower half to show.
  if (source.y < 0.0) { color = vec4(0.0); return; }
  color = vec4(0.0);
  if (source.x < -0.1 || source.x > aspect + 0.1 || source.y > 1.1 || t > 0.9) return;
  // A tiny person covers few dots, so each dot averages a wide patch or it would crawl.
  float grid = size < 0.6 ? fwidth(p.y) / size * 0.33 : 0.0;
  vec4 person = personAt(source);
  if (grid > 0.0) {
    vec4 sum = vec4(person.rgb * person.a, person.a);
    for (int i = 0; i < 8; i++) {
      vec2 step_ = vec2[8](vec2(-1), vec2(0, -1), vec2(1, -1), vec2(-1, 0), vec2(1, 0), vec2(-1, 1), vec2(0, 1), vec2(1))[i];
      vec4 one = personAt(source + step_ * grid);
      sum += vec4(one.rgb * one.a, one.a);
    }
    person = vec4(sum.rgb / max(sum.a, 0.001), sum.a / 9.0);
  }
  if (lag > 0.0) {
    float moving = smoothstep(0.04, 0.3, 1.0 - sizeAt(progress) / size) * smoothstep(0.015, 0.06, size);
    float light = dot(person.rgb, vec3(0.3, 0.59, 0.11));
    color = vec4(mix(person.rgb, dye * (0.35 + light * 1.2), 0.72), person.a * strength * moving);
    return;
  }
  float rush = smoothstep(0.1, 0.2, t) * (1.0 - smoothstep(0.5, 0.75, t));
  vec2 around = vec2(0.012, 0.0);
  float rim = person.a * (1.0 - min(personAt(source + around).a, min(personAt(source - around).a, personAt(source + around.yx).a)));
  color = vec4(person.rgb + dye * (rim * 1.3 + 0.12) * rush, person.a);
}`;
