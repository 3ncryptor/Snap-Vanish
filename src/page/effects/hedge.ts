import { STAGE } from './common';

/**
 * Homer backs into the hedge, except that the hedge is the user's own room. They sink back, and the
 * room itself closes over them from the outside in, face last. Once closed it is exactly the room.
 */
export const HEDGE_SCENE = `${STAGE}
in vec2 uv; out vec4 color;
uniform float clump; uniform float rustle; uniform float peek; uniform bool soft;
vec2 faceSpot() { return vec2((box.x + box.z) * 0.5, mix(box.y, box.w, 0.68)); }
/** When the room closes over this spot. */
float closesAt(vec2 p) {
  vec2 face = faceSpot();
  float reach = max(0.3, distance(face, vec2(box.x, box.y)));
  float far = distance(p, face) / reach;
  float ragged = (fbm(p / clump + 3.0) - 0.5) * 0.20 + (fbm(p / clump * 3.6 + 9.0) - 0.5) * 0.11;
  return mix(mix(0.60, 0.80, peek), 0.24, pow(clamp(far, 0.0, 1.15), 0.8)) + ragged;
}
vec3 inFrame(vec2 p) { return roomAt(clamp(toUv(p), 0.001, 0.999)); }
void main() {
  vec2 p = toPlace(uv);
  float back = over(0.05, 0.62);
  // The person gets smaller, softer, and takes on the light of the room around them.
  float size = mix(1.0, 0.84, back);
  vec2 feet = vec2((box.x + box.z) * 0.5, box.y);
  vec2 source = feet + (p - feet) / size;
  vec4 person = personAt(source);
  float blur = back * 0.0045, wide = 0.035;
  person = (person * 2.0 + personAt(source + vec2(blur, 0.0)) + personAt(source - vec2(blur, 0.0)) + personAt(source + vec2(0.0, blur)) + personAt(source - vec2(0.0, blur))) / 6.0;
  // Only what is right around them moves. The rest of the room stays as still as it is.
  float near = person.a;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * 0.7854;
    near = max(near, personAt(source + vec2(cos(turn), sin(turn)) * wide * (0.5 + 0.5 * float(i % 2))).a * (i % 2 == 0 ? 0.8 : 0.45));
  }

  float closed = (progress - closesAt(p)) / (soft ? 0.26 : 0.09); // below 0 is still open
  float late = 1.0 - smoothstep(0.0, 1.9, closed);
  vec2 q = p / clump * 0.9;
  vec2 stir = (vec2(fbm(q + vec2(clock * 0.9, 2.0)), fbm(q + vec2(7.0, clock * 1.1))) - 0.5) * 0.05 * rustle * near * over(0.06, 0.2) * late;

  vec3 result = behindAt(clamp(toUv(p + stir), 0.0, 1.0));
  vec3 around = (inFrame(vec2(box.x - 0.05, 0.6)) + inFrame(vec2(box.z + 0.05, 0.6)) + inFrame(vec2(box.x - 0.12, 0.35)) + inFrame(vec2(box.z + 0.12, 0.35))) * 0.25;
  vec3 dim = person.rgb * mix(vec3(1.0), 0.34 + around * 0.75, back * 0.8);
  // The room in front of them throws a shadow on them before it arrives.
  dim *= 1.0 - smoothstep(-1.5, 0.0, closed) * (soft ? 0.3 : 0.6);
  result = mix(result, dim, person.a);

  // What closes in is the room from just outside, sliding to where it belongs.
  vec2 outward = p - faceSpot();
  float away = length(outward);
  outward *= smoothstep(0.0, 0.2, away) / max(away, 0.001);
  vec2 from = p + outward * late * near * (soft ? 0.02 : 0.05) + stir;
  vec3 front = inFrame(from);
  float lift = (fbm(from / clump * 3.6 + 9.0) - fbm((from + vec2(0.012, -0.018)) / clump * 3.6 + 9.0)) * (soft ? 0.0 : 2.4);
  front *= 1.0 + (lift * 0.5 - 0.10) * late * near;
  result = mix(result, front, smoothstep(0.0, soft ? 1.0 : 0.22, closed));
  color = vec4(mix(result, roomAt(uv), over(0.93, 1.0)), 1.0);
}`;
