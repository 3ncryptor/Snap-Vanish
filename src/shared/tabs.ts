import { isMeetingOrigin, meetingCode } from './sites';
import { isHidden, type Meeting, type Status, type TabMessage } from './status';

const ask = <T>(tabId: number, message: TabMessage): Promise<T | undefined> =>
  // Tabs without our script reject, which only means they are not meetings.
  chrome.tabs.sendMessage<TabMessage, T | undefined>(tabId, message).catch(() => undefined);

/** Asks every tab, and returns the answer of each one that has a call running with Snap Vanish on. */
export async function askMeetings(message: TabMessage): Promise<Status[]> {
  const tabs = await chrome.tabs.query({});
  const answers = await Promise.all(tabs.map(({ id }) => (id === undefined ? undefined : ask<Status>(id, message))));
  return answers.filter((answer) => answer?.isOn === true) as Status[];
}

/** Sends every meeting the same way, so two calls can never swap places. */
export async function snapAll(): Promise<void> {
  const statuses = await askMeetings({ type: 'get-status' });
  await askMeetings({ type: 'snap', goal: statuses.some(isHidden) ? 'return' : 'vanish' });
}

/** What the meeting sees right now, or undefined if it has no camera. */
export const askPreview = (tabId: number, isPractice = false): Promise<string | undefined> => ask<string>(tabId, { type: 'preview', isPractice });

/** Plays the effect in the popup only. */
export const rehearse = (tabId: number): Promise<void> => ask<void>(tabId, { type: 'rehearse' });

export interface MeetingTab extends Meeting {
  readonly tabId: number;
  /** Undefined until the meeting opens a camera. */
  readonly status: Status | undefined;
  /** Open since before the extension was installed or updated, so none of our code runs in it yet. */
  readonly needsReload: boolean;
}

/** The meeting the popup is about: the tab in front, or else one with a camera running, or else any. */
export async function findMeeting(): Promise<MeetingTab | undefined> {
  const [tabs, [front]] = await Promise.all([chrome.tabs.query({}), chrome.tabs.query({ active: true, lastFocusedWindow: true })]);
  const found = await Promise.all(tabs.map(async ({ id, url, status: loading }): Promise<MeetingTab | undefined> => {
    if (id === undefined) return undefined;
    const [meeting, status] = await Promise.all([ask<Meeting>(id, { type: 'find-meeting' }), ask<Status>(id, { type: 'get-status' })]);
    if (meeting) return { tabId: id, code: meeting.code, status, needsReload: false };
    // Chrome only tells us the address of meeting sites. A tab that is still loading may yet answer.
    if (!url || loading !== 'complete' || !isMeetingOrigin(url)) return undefined;
    return { tabId: id, code: meetingCode(url), status: undefined, needsReload: true };
  }));
  const meetings = found.filter((one) => one !== undefined);
  return meetings.find(({ tabId }) => tabId === front?.id) ?? meetings.find(({ status }) => status?.hasCamera) ?? meetings.find(({ needsReload }) => !needsReload) ?? meetings[0];
}
