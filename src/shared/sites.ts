const MEETING_HOSTS = /^(meet\.google\.com|teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft|([a-z0-9-]+\.)*zoom\.us)$/;

export function isMeetingOrigin(origin: string): boolean {
  try {
    const { protocol, hostname } = new URL(origin);
    return protocol === 'https:' && MEETING_HOSTS.test(hostname);
  } catch {
    return false;
  }
}

const MEET_CODE = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[\w-]+)/;

/** The meeting an address points to. Only Meet has a stable one, so other sites give null. */
export function meetingCode(address: string): string | null {
  const { hostname, pathname } = new URL(address);
  return hostname === 'meet.google.com' ? (MEET_CODE.exec(pathname)?.[1] ?? null) : null;
}
