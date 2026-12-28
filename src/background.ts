import type { BackgroundMessage, TabMessage } from './shared/status';
import { snapAll } from './shared/tabs';

/** Off everywhere until switched on, and only for that tab's meeting. Forgotten when the browser closes. */
interface Power {
  readonly code: string | null;
}
const keyOf = (tabId: number): string => `on:${tabId}`;

async function isOn(tabId: number, code: string | null): Promise<boolean> {
  const key = keyOf(tabId);
  const power = (await chrome.storage.session.get(key))[key] as Power | undefined;
  if (!power) return false;
  if (power.code && code && power.code !== code) {
    await chrome.storage.session.remove(key); // a different meeting in the same tab
    return false;
  }
  if (code && !power.code) await chrome.storage.session.set({ [key]: { code } satisfies Power });
  return true;
}

async function switchTab(tabId: number, code: string | null, turnOn: boolean): Promise<void> {
  if (turnOn) await chrome.storage.session.set({ [keyOf(tabId)]: { code } satisfies Power });
  else await chrome.storage.session.remove(keyOf(tabId));
  const message: TabMessage = { type: 'power', isOn: turnOn };
  await chrome.tabs.sendMessage(tabId, message).catch(() => undefined); // it asks for itself when it loads
}

chrome.commands.onCommand.addListener((command) => {
  if (command === 'snap') void snapAll();
});

chrome.tabs.onRemoved.addListener((tabId) => void chrome.storage.session.remove(keyOf(tabId)));

chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, respond) => {
  if (message.type === 'switch') {
    void switchTab(message.tabId, message.code, message.isOn).then(() => respond(true));
    return true;
  }
  const tabId = sender.tab?.id;
  if (tabId === undefined) return;
  if (message.type === 'is-on') {
    void isOn(tabId, message.code).then(respond);
    return true;
  }
  // The badge says when Snap Vanish is on, and when you are gone, since you still see your own room.
  const text = message.phase === 'present' ? (message.isOn ? 'ON' : '') : 'GONE';
  void chrome.action.setBadgeBackgroundColor({ tabId, color: text === 'GONE' ? '#2a1712' : '#d8472b' });
  void chrome.action.setBadgeTextColor({ tabId, color: '#fff6ec' });
  void chrome.action.setBadgeText({ tabId, text });
});
