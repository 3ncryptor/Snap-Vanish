/** Draws the guide hands as smooth, softly lit skin. Each hand is 21 joints joined by rounded cones. */
export const HAND_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

export const HAND_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform vec3 joints[42];
uniform float handCount;
uniform vec2 middle; // of the picture, in palms
uniform vec2 view; // width and height of the picture in palms
uniform float fade;
uniform float time;
uniform vec3 light; // x, y, amount
uniform float angle;
uniform float effect; // dust 0, portal 1, floo 2, hedge 3, shrink 4, fly 5, shield 6, butterflies 7, whip 8

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float cone(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
float handScale(int h) { return distance(joints[h], joints[h + 9]); }

/** x is the distance, y is 1 on the sleeve and 2 on the sling ring. */
vec2 hand(vec3 p, int h) {
  float s = handScale(h);
  vec3 wrist = joints[h];
  float bound = distance(p, mix(wrist, joints[h + 9], 0.8)) - s * 1.75;
  vec3 down = normalize(wrist - joints[h + 9]);
  vec3 cuff = wrist + down * s * 0.55;
  float sleeve = cone(p, cuff, wrist + down * s * (effect == 5.0 ? 0.95 : 4.0), s * 0.36, s * (effect == 5.0 ? 0.4 : 0.5));
  if (bound > s * 0.6) return vec2(min(bound, sleeve), 1.0);
  float palm = cone(p, wrist, joints[h + 5], s * 0.2, s * 0.17);
  palm = smin(palm, cone(p, wrist, joints[h + 9], s * 0.2, s * 0.175), s * 0.16);
  palm = smin(palm, cone(p, wrist, joints[h + 13], s * 0.2, s * 0.165), s * 0.16);
  palm = smin(palm, cone(p, wrist, joints[h + 17], s * 0.18, s * 0.15), s * 0.16);
  palm = smin(palm, cone(p, joints[h + 1], joints[h + 2], s * 0.21, s * 0.15), s * 0.2);
  palm = smin(palm, cone(p, wrist + down * s * 0.7, wrist, s * 0.235, s * 0.215), s * 0.14);
  float d = palm;
  for (int f = 0; f < 5; f++) {
    int base = h + 1 + f * 4;
    float r = s * (f == 0 ? 0.142 : f == 4 ? 0.105 : 0.125);
    float finger = cone(p, joints[base], joints[base + 1], r * 1.14, r * 1.04);
    finger = smin(finger, cone(p, joints[base + 1], joints[base + 2], r * 1.05, r * 0.95), s * 0.03);
    finger = smin(finger, cone(p, joints[base + 2], joints[base + 3], r * 0.96, r * 0.8), s * 0.03);
    d = smin(d, finger, s * 0.055);
  }
  vec2 result = sleeve < d ? vec2(sleeve, 1.0) : vec2(d, 0.0);
  if (effect == 1.0 && h == 0) {
    vec3 a = mix(joints[5], joints[6], 0.55), b = mix(joints[9], joints[10], 0.5);
    vec3 out3 = normalize(cross(b - a, joints[6] - joints[5])) * s * 0.15;
    float ring = min(cone(p, a + out3, b + out3, s * 0.055, s * 0.055), cone(p, a - out3, b - out3, s * 0.055, s * 0.055));
    if (ring < result.x) result = vec2(ring, 2.0);
  }
  return result;
}
vec2 scene(vec3 p) {
  vec2 d = hand(p, 0);
  if (handCount > 1.5) { vec2 other = hand(p, 21); if (other.x < d.x) d = other; }
  return d;
}
vec3 normalAt(vec3 p) {
  const vec2 e = vec2(1, -1) * 0.004;
  return normalize(e.xyy * scene(p + e.xyy).x + e.yyx * scene(p + e.yyx).x + e.yxy * scene(p + e.yxy).x + e.xxx * scene(p + e.xxx).x);
}
/** Sparks and glows that show what the gesture sets off. */
vec3 glow(vec2 p) {
  vec2 q = p - light.xy;
  float amount = light.z;
  if (effect == 1.0) {
    float behind = mod(angle - atan(q.y, q.x), 6.2832);
    float lit = behind < amount * 6.2832 ? exp(-behind * mix(0.9, 0.12, step(1.0, amount))) : 0.0;
    float off = abs(length(q) - ${(0.82).toFixed(2)});
    float spray = hash(floor(vec2(atan(q.y, q.x) * 60.0, length(q) * 28.0 - time * 22.0)));
    float sparks = step(0.93, spray) * exp(-off * 7.0) * step(${(0.82).toFixed(2)}, length(q) + 0.04);
    return vec3(1.0, 0.45, 0.1) * lit * (exp(-off * off * 900.0) * 2.4 + exp(-off * 9.0) * 0.45 + sparks * 1.5) * step(0.001, amount);
  }
  if (effect == 2.0) {
    float n = hash(floor(vec2(p.x * 26.0, p.y * 26.0 - time * 30.0)));
    float flame = exp(-abs(q.x) * 1.1) * smoothstep(2.4 * amount, 0.0, q.y + 0.7 + sin(q.x * 7.0 + time * 13.0) * 0.16);
    return vec3(0.16, 1.0, 0.42) * amount * (flame * (0.55 + n * 0.5) + exp(-dot(q, q) * 1.4) * 0.5);
  }
  if (effect == 4.0) return vec3(1.0, 0.16, 0.1) * amount * (exp(-dot(q, q) * 26.0) * 1.3 + exp(-dot(q, q) * 3.0) * 0.35);
  if (effect == 5.0) { // wind rushing past
    float turn = angle * 0.6;
    vec2 r = vec2(cos(turn) * p.x + sin(turn) * p.y, cos(turn) * p.y - sin(turn) * p.x);
    float row = floor(r.y * 9.0), n = hash(vec2(row, 3.0));
    float dash = smoothstep(0.0, 0.5, fract(r.x * 0.16 * sign(r.x) - time * (0.5 + n) + n * 7.0)) * step(0.55, n) * smoothstep(0.5, 0.2, abs(fract(r.y * 9.0) - 0.5));
    return vec3(0.55, 0.78, 1.0) * dash * 0.16 * amount * smoothstep(0.3, 1.6, abs(p.x));
  }
  if (effect == 6.0) {
    float away = length(q), turn = atan(q.y, q.x);
    float drawn = step(mod(angle - turn, 6.2832), amount * 6.2832);
    float lines = exp(-abs(away - 0.82) * 60.0) + exp(-abs(away - 0.72) * 80.0) + exp(-abs(away - 0.4) * 80.0);
    for (int i = 0; i < 2; i++) {
      float t = turn + time * (i == 0 ? 0.5 : -0.5) + float(i) * 0.785;
      float side = mod(t, 1.5708) - 0.7854;
      lines += exp(-abs(cos(side) * away - 0.52) * 80.0) * step(away, 0.76);
    }
    return vec3(1.0, 0.47, 0.12) * drawn * smoothstep(0.0, 0.2, amount) * (lines + exp(-abs(away - 0.8) * 9.0) * 0.3);
  }
  if (effect == 7.0) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 14; i++) {
      float id = float(i), a = hash(vec2(id, 2.0)), b = hash(vec2(id, 9.0)), age = max(0.0, angle - a * 0.4);
      float turn = (b - 0.5) * 3.4 + 1.57;
      vec2 at = vec2(cos(turn), sin(turn)) * (1.0 - exp(-age * 1.4)) * (0.9 + a * 1.1) + vec2(sin(age * 3.0 + id) * 0.12, age * 0.1);
      vec2 w = (q - at) / (0.17 + a * 0.08);
      w.x = abs(w.x) / max(0.15, abs(cos(time * 13.0 + id * 2.0)));
      float wing = min(length((w - vec2(0.5, 0.35)) * vec2(1.0, 1.35)) - 0.5, length((w - vec2(0.38, -0.4)) * vec2(1.2, 1.2)) - 0.36);
      sum += mix(vec3(0.15, 0.5, 1.0), vec3(0.6, 0.9, 1.0), a) * smoothstep(0.08, -0.05, wing) * smoothstep(0.0, 0.15, age);
    }
    return sum * amount;
  }
  if (effect == 8.0) {
    float behind = q.x * -angle;
    float line = exp(-abs(q.y + sin(behind * 5.0 - time * 9.0) * 0.05 * behind + behind * behind * 0.16) * 34.0) * step(0.0, behind) * exp(-behind * 1.1);
    return vec3(1.0, 0.47, 0.12) * amount * (line * 1.8 + exp(-dot(q, q) * 40.0));
  }
  if (effect == 0.0) {
    float reach = (1.0 - amount) * 1.6;
    float ring = exp(-pow((length(q) - reach) * 9.0, 2.0));
    return vec3(1.0, 0.85, 0.65) * (ring * amount * 0.5 + exp(-dot(q, q) * 22.0) * amount);
  }
  return vec3(0.0);
}
void main() {
  vec2 p = (uv - 0.5) * view + middle;
  vec3 eye = vec3(0.0, 0.0, 13.0), ray = normalize(vec3(p, 0.0) - eye);
  float t = 9.5; vec2 hit = vec2(1.0); float nearest = 1.0;
  for (int i = 0; i < 72; i++) {
    hit = scene(eye + ray * t);
    nearest = min(nearest, hit.x);
    if (hit.x < 0.0015 || t > 17.0) break;
    t += hit.x * 0.92;
  }
  vec3 shine = glow(p);
  vec3 result = vec3(0.0); float cover = 0.0;
  if (t < 17.0 && hit.x < 0.03) {
    vec3 at = eye + ray * t, n = normalAt(at);
    vec3 key = normalize(vec3(-0.5, 0.75, 0.75)), rim = normalize(vec3(0.8, 0.25, -0.45));
    float wrap = clamp((dot(n, key) + 0.35) / 1.35, 0.0, 1.0);
    float shade = 1.0;
    for (int i = 1; i < 5; i++) { float reach = 0.07 * float(i); shade -= max(0.0, reach - scene(at + n * reach).x) * 1.5 / float(i); }
    shade = clamp(shade, 0.25, 1.0);
    float gleam = pow(max(0.0, dot(reflect(ray, n), key)), hit.y == 2.0 ? 40.0 : 18.0);
    vec3 base = hit.y == 1.0 ? vec3(0.085, 0.09, 0.105) : hit.y == 2.0 ? vec3(0.78, 0.55, 0.2) : vec3(0.83, 0.58, 0.45);
    // Skin lets red light through where it turns away from the lamp.
    vec3 lit = hit.y == 0.0 ? mix(vec3(0.42, 0.13, 0.08), vec3(1.0), smoothstep(0.0, 0.75, wrap)) * (0.2 + wrap) : vec3(0.25 + wrap);
    result = base * lit * shade + vec3(1.0, 0.95, 0.9) * gleam * (hit.y == 2.0 ? 0.8 : 0.09);
    result += pow(max(0.0, dot(n, rim)), 2.0) * vec3(0.5, 0.55, 0.65) * 0.35 * shade;
    result += glow(at.xy + n.xy * 0.4) * 0.3;
    result = pow(result, vec3(0.86));
    cover = 1.0;
  } else cover = smoothstep(0.02, 0.0, nearest) * 0.6;
  // Premultiplied, so light can add to whatever is behind the canvas.
  color = vec4(result * cover + shine, max(cover, clamp(max(shine.r, max(shine.g, shine.b)), 0.0, 1.0) * 0.7)) * fade;
}`;
