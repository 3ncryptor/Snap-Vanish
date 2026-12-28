import { HEADER, NOISE, ROOM } from '../shaders';

/** Shared by every movie effect. Places are in picture heights, with y up. */
export const STAGE = `${HEADER}
${NOISE}${ROOM}
uniform sampler2D live; uniform sampler2D mask;
uniform float progress; uniform float clock; uniform float aspect;
uniform vec4 box; // the person: left, bottom, right, top
uniform vec3 spot; // where the gesture was made: x, y, size
uniform vec3 dye;
vec2 toPlace(vec2 at) { return vec2(at.x * aspect, at.y); }
vec2 toUv(vec2 p) { return vec2(p.x / aspect, p.y); }
float over(float from, float to) { return smoothstep(from, to, progress); }
/** The room, taking over from the camera so softly that the change does not show. */
vec3 behindAt(vec2 at) {
  float hidden = max(smoothstep(0.2, 0.5, texture(mask, at).g) * smoothstep(0.0, 0.03, progress), smoothstep(0.05, 0.9, progress));
  return mix(texture(live, at).rgb, roomAt(at), hidden);
}
/** The person as they are right now, with nothing around them. */
vec4 personAt(vec2 p) {
  vec2 at = toUv(p);
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return vec4(0.0);
  return vec4(texture(live, at).rgb, smoothstep(0.42, 0.8, texture(mask, at).r));
}
`;
