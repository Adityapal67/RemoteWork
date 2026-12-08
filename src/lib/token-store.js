export function shouldRememberLaptopKey(isLoopback, rememberFlag) {
  return Boolean(isLoopback && rememberFlag === '1');
}

export function storageKind(isLoopback, rememberFlag) {
  return shouldRememberLaptopKey(isLoopback, rememberFlag) ? 'local' : 'session';
}

export function isLoopbackHostname(hostname) {
  return /^(127\.0\.0\.1|localhost)$/.test(hostname || '');
}
