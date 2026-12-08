export function parseDeepLink(search) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search || '');
  return {
    requestId: params.get('request') || '',
    terminal: params.get('terminal') === '1'
  };
}

export function pairingHash(code) {
  return code ? `#pair=${code}` : '';
}
