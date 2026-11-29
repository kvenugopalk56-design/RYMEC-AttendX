const DEVICE_KEY = 'rymec_attendx_device_fp';

export function getClientDeviceFingerprint(usn?: string): string {
  // For seeded demo USNs, match their registered primary device fingerprint unless overridden
  const custom = localStorage.getItem(DEVICE_KEY);
  if (custom) return custom;

  if (usn === '3VC24CS001') return 'dev-fp-3vc24cs001-pixel9';
  if (usn === '3VC24CS002') return 'dev-fp-3vc24cs002-iphone16';

  const generated = `web-fp-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(DEVICE_KEY, generated);
  return generated;
}

export function setCustomDeviceFingerprint(fp: string | null) {
  if (fp) localStorage.setItem(DEVICE_KEY, fp);
  else localStorage.removeItem(DEVICE_KEY);
}
