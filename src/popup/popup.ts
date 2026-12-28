import { surpriseLook } from '../shared/dust-look';
import { MOVIE_IDS, surpriseMovieLook } from '../shared/movie-looks';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../shared/settings';
import type { BackgroundMessage } from '../shared/status';
import { askMeetings, askPreview, findMeeting, rehearse, snapAll, type MeetingTab } from '../shared/tabs';
import { VANISHES, VANISH_IDS } from '../shared/vanishes';
import { fillChoices, type Control } from './controls';
import { describe } from './describe';
import { element } from './dom';
import { buildDustPanel } from './dust-panel';
import { GesturePanel } from './gesture-panel';
import { LiveView } from './live-view';
import { buildMoviePanel } from './movie-panel';

const REFRESH_MS = 400;
/** The meter has to keep up with a hand. */
const PRACTICE_REFRESH_MS = 100;
/** Wait for a slider to rest before playing the preview. */
const PREVIEW_AFTER_MS = 260;

const enabled = element('enabled', HTMLInputElement);
const snap = element('snap', HTMLButtonElement);
const preview = element('preview', HTMLButtonElement);
const form = element('settings', HTMLFormElement);
const details = element('details', HTMLDivElement);
const settingsButton = element('open-settings', HTMLButtonElement);
const view = new LiveView(element('live', HTMLCanvasElement), async () => (meeting?.status?.hasCamera ? askPreview(meeting.tabId, isPractising()) : undefined));

let settings: Settings = parseSettings(undefined);
let meeting: MeetingTab | undefined;
/** What the user just chose, shown until the meeting has caught up. */
let isOn = false;
let controls: readonly Control<Settings>[] = [];
let gesturePanel: GesturePanel | undefined;
let openTab = 'gesture';
let previewTimer: ReturnType<typeof setTimeout> | undefined;

const isPractising = (): boolean => !details.hidden && openTab === 'gesture';

function showSettings(): void {
  const isDust = settings.vanish === 'dust';
  element('look-dust', HTMLDivElement).hidden = !isDust;
  // Movie vanishes have few enough controls to keep them all under Look.
  tab('motion').hidden = !isDust;
  if (!isDust && openTab === 'motion') chooseTab('look');
  for (const control of controls) control.show(settings);
}

async function change(patch: Partial<Settings>): Promise<void> {
  settings = parseSettings({ ...settings, ...patch });
  showSettings();
  await chrome.storage.local.set({ settings });
}

/** Shows a change to the effect at once, in the popup only. */
function changeEffect(patch: Partial<Settings>): void {
  void change(patch);
  clearTimeout(previewTimer);
  previewTimer = setTimeout(playPreview, PREVIEW_AFTER_MS);
}

function playPreview(): void {
  if (meeting && !preview.disabled) void rehearse(meeting.tabId);
}

async function refresh(): Promise<void> {
  const [found, statuses] = await Promise.all([findMeeting(), askMeetings({ type: 'get-status' })]);
  meeting = found;
  const needsReload = found?.needsReload === true;
  enabled.disabled = !found || needsReload;
  enabled.checked = Boolean(found) && !needsReload && isOn;
  const words = describe(needsReload ? 'needs-reload' : found ? isOn : undefined, statuses, settings);
  gesturePanel?.showAttempt(isPractising() ? found?.status : undefined);
  const title = element('status', HTMLParagraphElement);
  if (title.textContent !== words.title) title.textContent = words.title; // screen readers announce every write
  element('hint', HTMLParagraphElement).textContent = words.hint;
  element('snap-label', HTMLSpanElement).textContent = words.action;
  element('shortcut', HTMLElement).hidden = needsReload; // the shortcut only snaps
  snap.disabled = !words.canSnap;
  preview.disabled = !words.canSnap || words.scene !== 'here';
  document.body.dataset.scene = words.scene;
}

async function switchMeeting(turnOn: boolean): Promise<void> {
  if (!meeting) return;
  isOn = turnOn;
  const message: BackgroundMessage = { type: 'switch', tabId: meeting.tabId, code: meeting.code, isOn };
  await chrome.runtime.sendMessage(message);
  await refresh();
}

/** A tab from before the install has none of our code. Reloading adds it, and the switch waits for it already on. */
async function pressMain(): Promise<void> {
  if (!meeting?.needsReload) return snapAll().then(refresh);
  const { tabId } = meeting;
  await switchMeeting(true);
  await chrome.tabs.reload(tabId);
}

/** The switch as it was left for this meeting. */
async function readPower(): Promise<boolean> {
  meeting = await findMeeting();
  if (!meeting) return false;
  const key = `on:${meeting.tabId}`;
  return Boolean((await chrome.storage.session.get(key))[key]);
}

async function showShortcut(): Promise<void> {
  const command = (await chrome.commands.getAll()).find(({ name }) => name === 'snap');
  element('shortcut', HTMLElement).textContent = command?.shortcut ?? '';
}

function buildControls(): readonly Control<Settings>[] {
  const current = (): Settings => settings;
  const movies = element('look-movies', HTMLDivElement);
  gesturePanel = new GesturePanel((patch) => void change(patch), current);
  return [
    fillChoices({
      id: 'vanishes',
      options: VANISH_IDS.map((id) => ({ value: id, label: VANISHES[id].who, note: VANISHES[id].what })),
      read: ({ vanish }) => vanish,
      write: (value) => {
        const vanish = VANISH_IDS.find((id) => id === value) ?? DEFAULT_SETTINGS.vanish;
        if (isPractising()) void change({ vanish });
        else changeEffect({ vanish });
      },
    }),
    gesturePanel,
    buildDustPanel(changeEffect, current),
    ...MOVIE_IDS.map((id) => buildMoviePanel(movies, id, changeEffect, current)),
  ];
}

function surprise(): void {
  const { vanish, movies } = settings;
  if (vanish === 'dust') changeEffect({ dust: surpriseLook(Math.random) });
  else changeEffect({ movies: { ...movies, [vanish]: surpriseMovieLook(vanish, Math.random) } });
}

/** Puts the chosen vanish back to how it is in the film. */
function reset(): void {
  const { vanish, movies } = settings;
  const times = { ...settings.times, [vanish]: DEFAULT_SETTINGS.times[vanish] };
  if (vanish === 'dust') changeEffect({ times, dust: DEFAULT_SETTINGS.dust });
  else changeEffect({ times, movies: { ...movies, [vanish]: DEFAULT_SETTINGS.movies[vanish] } });
}

const TABS = ['gesture', 'look', 'motion'] as const;
type TabName = (typeof TABS)[number];
const tab = (name: TabName): HTMLButtonElement => element(`tab-${name}`, HTMLButtonElement);

function chooseTab(chosen: TabName): void {
  openTab = chosen;
  details.dataset.tab = chosen;
  for (const name of TABS) {
    const isChosen = name === chosen;
    tab(name).setAttribute('aria-selected', String(isChosen));
    tab(name).tabIndex = isChosen ? 0 : -1;
    element(`panel-${name}`, HTMLDivElement).hidden = !isChosen;
  }
  gesturePanel?.setOpen(isPractising());
}

/** One panel at a time, moved between with a click or the arrow keys. */
function buildTabs(): void {
  for (const name of TABS) {
    tab(name).addEventListener('click', () => chooseTab(name));
    tab(name).addEventListener('keydown', ({ key }) => {
      const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
      if (step === 0) return;
      const shown = TABS.filter((one) => !tab(one).hidden);
      const next = shown[(shown.indexOf(name) + step + shown.length) % shown.length];
      chooseTab(next);
      tab(next).focus();
    });
  }
  chooseTab('gesture');
}

async function keepFresh(): Promise<never> {
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, isPractising() ? PRACTICE_REFRESH_MS : REFRESH_MS));
    await refresh();
  }
}

async function start(): Promise<void> {
  controls = buildControls();
  buildTabs();
  settings = parseSettings((await chrome.storage.local.get('settings')).settings);
  showSettings();
  isOn = await readPower();

  enabled.addEventListener('change', () => void switchMeeting(enabled.checked));
  settingsButton.addEventListener('click', () => {
    details.hidden = !details.hidden;
    document.body.classList.toggle('is-open', !details.hidden);
    settingsButton.setAttribute('aria-expanded', String(!details.hidden));
    gesturePanel?.setOpen(isPractising());
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  preview.addEventListener('click', playPreview);
  element('surprise', HTMLButtonElement).addEventListener('click', surprise);
  element('reset', HTMLButtonElement).addEventListener('click', reset);
  snap.addEventListener('click', () => void pressMain());
  element('change-shortcut', HTMLButtonElement).addEventListener('click', () => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

  await Promise.all([refresh(), showShortcut()]);
  void keepFresh();
  void view.run();
}

void start();
