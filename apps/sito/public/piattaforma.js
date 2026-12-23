export function normalizzaArchitettura(architettura, bitness) {
  const valore = String(architettura || '').toLowerCase();
  if (['arm64', 'aarch64'].includes(valore) || (valore === 'arm' && String(bitness) === '64')) return 'arm64';
  if (['x86_64', 'amd64'].includes(valore) || (valore === 'x86' && String(bitness) === '64')) return 'x64';
  if (valore === 'x86' && String(bitness) === '32') return 'x86';
  return null;
}

export async function rilevaPiattaforma(navigatore = globalThis.navigator) {
  const ua = String(navigatore.userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod|android/.test(ua)) return { os: 'mobile', arch: null };
  const piattaforma = (navigatore.userAgentData?.platform || navigatore.platform || '').toLowerCase();
  const os = piattaforma.includes('win')
    ? 'windows'
    : piattaforma.includes('mac')
      ? 'macos'
      : piattaforma.includes('linux')
        ? 'linux'
        : 'altro';
  if (os === 'macos') return { os, arch: 'universal' };

  let arch = null;
  try {
    const hints = await navigatore.userAgentData?.getHighEntropyValues?.(['architecture', 'bitness']);
    arch = normalizzaArchitettura(hints?.architecture, hints?.bitness);
  } catch {
    arch = null;
  }
  if (!arch && /aarch64|arm64|armv8/.test(ua)) arch = 'arm64';
  if (!arch && os !== 'windows' && /x86_64|amd64|x64/.test(ua)) arch = 'x64';
  return { os, arch };
}
