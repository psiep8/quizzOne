#!/usr/bin/env node
/**
 * Prova di riproduzione reale in Chromium headless (Playwright).
 * Legge da stdin { baseUrl, urls, audioUrls, deep } e verifica decodifica
 * audio/immagini e autoplay TV senza tocco. Restituisce JSON su stdout.
 */
import { chromium } from 'playwright';

const AUDIO_EXT = ['.m4a', '.mp3', '.ogg', '.wav'];
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const ext = (name) => {
  const dot = String(name).lastIndexOf('.');
  return dot < 0 ? '' : String(name).slice(dot).toLowerCase();
};

async function readStdin() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

async function main() {
  const request = await readStdin();
  const baseUrl = String(request.baseUrl ?? '').replace(/\/+$/, '');
  const urls = Array.isArray(request.urls) ? request.urls : [];
  const audioUrls = Array.isArray(request.audioUrls) ? request.audioUrls : [];
  if (!baseUrl || !urls.length) {
    return {
      status: 'NON_ESEGUITO', checked: 0, failed: 0, autoplayBlocked: false,
      failures: [], message: 'Nessuna URL da provare',
    };
  }
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    const failures = [];
    let checked = 0;
    for (const url of urls) {
      checked += 1;
      const full = `${baseUrl}${url}`;
      try {
        const response = await context.request.get(full, { timeout: 10000 });
        if (!response.ok()) {
          failures.push(`${url} (HTTP ${response.status()})`);
          continue;
        }
        const bytes = await response.body();
        const kind = AUDIO_EXT.includes(ext(url)) ? 'audio'
          : IMAGE_EXT.includes(ext(url)) ? 'image' : 'data';
        if (kind === 'data') continue;
        const base64 = bytes.toString('base64');
        const decoded = await page.evaluate(async ({ base64, kind }) => {
          const binary = atob(base64);
          const array = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) array[i] = binary.charCodeAt(i);
          if (kind === 'image') {
            const blob = new Blob([array]);
            const img = new Image();
            img.src = URL.createObjectURL(blob);
            try {
              await img.decode();
              return {
                ok: img.naturalWidth > 0 && img.naturalHeight > 0,
                detail: `${img.naturalWidth}x${img.naturalHeight}`,
              };
            } catch (error) {
              return { ok: false, detail: String(error?.message ?? error) };
            } finally {
              URL.revokeObjectURL(img.src);
            }
          }
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const audioContext = new AudioCtx();
          try {
            await audioContext.decodeAudioData(array.buffer);
            return { ok: true, detail: 'decodificato' };
          } catch (error) {
            return { ok: false, detail: String(error?.message ?? error) };
          } finally {
            await audioContext.close().catch(() => {});
          }
        }, { base64, kind });
        if (!decoded.ok) failures.push(`${url} (${decoded.detail})`);
      } catch (error) {
        failures.push(`${url} (${error?.message ?? error})`);
      }
    }
    let autoplayBlocked = false;
    let autoplayDetail = '';
    if (audioUrls.length) {
      const autoplayPage = await context.newPage();
      try {
        const result = await autoplayPage.evaluate(async ({ full }) => {
          const audio = new Audio(full);
          audio.muted = false;
          try {
            await Promise.race([
              audio.play(),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
            ]);
            audio.pause();
            return { blocked: false, detail: 'riprodotto' };
          } catch (error) {
            const name = String(error?.name ?? '');
            const message = String(error?.message ?? error);
            return {
              blocked: name === 'NotAllowedError' || /not allowed|gesture/i.test(message),
              detail: `${name}: ${message}`,
            };
          }
        }, { full: `${baseUrl}${audioUrls[0]}` });
        autoplayBlocked = result.blocked;
        autoplayDetail = result.detail;
      } catch (error) {
        autoplayBlocked = true;
        autoplayDetail = String(error?.message ?? error);
      }
    }
    const failed = failures.length;
    let message;
    if (failed > 0) message = `${failed} voci non decodificate in Chromium headless`;
    else if (autoplayBlocked) message = 'Autoplay TV bloccato senza gesto: lo sblocco utente resta necessario';
    else message = request.deep ? 'Tutte le voci riprodotte in Chromium headless' : 'Campione riprodotto in Chromium headless';
    return {
      status: failed > 0 ? 'FALLITO' : 'OK',
      checked, failed, autoplayBlocked, failures: failures.slice(0, 50),
      message: autoplayDetail ? `${message} (${autoplayDetail})` : message,
    };
  } catch (error) {
    return {
      status: 'NON_ESEGUITO', checked: 0, failed: 0, autoplayBlocked: false,
      failures: [], message: `Playwright non disponibile: ${error?.message ?? error}`,
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

console.log(JSON.stringify(await main()));