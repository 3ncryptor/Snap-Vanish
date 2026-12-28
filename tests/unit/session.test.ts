import { beforeEach, describe, expect, test, vi } from 'vitest';
import { describe as describeView } from '../../src/popup/describe';
import { Session } from '../../src/page/session';
import { parseLook, PRESETS, surpriseLook } from '../../src/shared/dust-look';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/shared/settings';
import { isMeetingOrigin } from '../../src/shared/sites';
import type { Phase, Status } from '../../src/shared/status';

describe('Session', () => {
  let clock = 0;
  let phases: Phase[] = [];
  let session: Session;
  beforeEach(() => {
    vi.useFakeTimers();
    clock = 0;
    phases = [];
    session = new Session(() => clock, (phase) => phases.push(phase));
  });

  test('goes away and comes back', () => {
    session.toggle(2);
    clock = 1000;
    expect([session.phase, session.progress]).toEqual(['vanishing', 0.5]);
    clock = 2000;
    expect([session.phase, session.progress]).toEqual(['vanished', 1]);
    session.toggle(2);
    clock = 2500;
    expect([session.phase, session.progress]).toEqual(['returning', 0.75]);
    clock = 4000;
    expect([session.phase, session.progress]).toEqual(['present', 0]);
    expect(phases).toEqual(['vanishing', 'vanished', 'returning', 'present']);
  });

  test('ignores a snap while the dust is moving', () => {
    session.toggle(2);
    clock = 1000;
    session.toggle(2);
    expect(session.phase).toBe('vanishing');
  });

  test('finishes even if the camera stops sending frames', () => {
    session.toggle(1);
    clock = 1020;
    vi.advanceTimersByTime(1020);
    expect(phases).toEqual(['vanishing', 'vanished']);
  });
});

test('bad stored settings fall back or are limited', () => {
  expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  expect(parseSettings({ sensitivity: 9, duration: NaN, dust: { direction: -5, size: 7, start: 'nowhere', color: 'red' } })).toEqual({
    ...DEFAULT_SETTINGS, sensitivity: 1, dust: { ...DEFAULT_SETTINGS.dust, direction: 0, size: 1 },
  });
});

test('settings from version 1.0 keep their direction and speed', () => {
  const settings = parseSettings({ sensitivity: 0.5, duration: 2, direction: 180 });
  expect(settings).toMatchObject({ times: { dust: { out: 2, back: 2 } }, dust: { direction: 180 } });
});

test('every ready-made and surprise look is valid', () => {
  let seed = 1;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const looks = [...PRESETS.map(({ look }) => look), ...Array.from({ length: 200 }, () => surpriseLook(random))];
  for (const look of looks) expect(parseLook(look)).toEqual(look);
});

test('only real meeting sites may use the engine', () => {
  for (const origin of ['https://meet.google.com', 'https://app.zoom.us', 'https://zoom.us', 'https://teams.live.com']) expect(isMeetingOrigin(origin)).toBe(true);
  for (const origin of ['http://meet.google.com', 'https://meet.google.com.evil.test', 'https://evilzoom.us', 'null', '']) expect(isMeetingOrigin(origin)).toBe(false);
});

test('the popup only offers a snap when it will work', () => {
  const ready: Status = { isOn: true, isRehearsing: false, vanish: 'dust', gesture: { id: 'dust', progress: 0 }, spell: undefined, hasCamera: true, phase: 'present', engine: 'ready', roomReady: true, canHear: true };
  expect(describeView(true, [ready], DEFAULT_SETTINGS).canSnap).toBe(true);
  expect(describeView(true, [{ ...ready, phase: 'vanished', engine: 'failed' }], DEFAULT_SETTINGS).canSnap).toBe(true);
  for (const status of [undefined, { ...ready, roomReady: false }, { ...ready, engine: 'failed' as const }, { ...ready, phase: 'vanishing' as const }]) {
    expect(describeView(true, status ? [status] : [], DEFAULT_SETTINGS).canSnap).toBe(false);
  }
  expect(describeView(false, [ready], DEFAULT_SETTINGS).canSnap).toBe(false);
  expect(describeView(true, [{ ...ready, phase: 'vanished' }, ready], DEFAULT_SETTINGS).title).toBe('Still visible in one meeting');
});

test('starting over before the dust settles counts as a new run', () => {
  const session = new Session(() => 0, () => undefined);
  session.toggle(3);
  const { run } = session;
  session.reset();
  session.toggle(3);
  expect(session.phase).toBe('vanishing');
  expect(session.run).not.toBe(run);
});
