import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { GAME_TIMINGS } from '../../apps/frontend/src/app/shared/models/game-timings.ts';
import {
  FADE_OUT_FLOOR_DB,
  curvaFadeOutDb,
} from '../../apps/frontend/src/app/features/games/song/music-fade.ts';

/**
 * NF-02 — forma d'onda registrata in headless.
 *
 * Chromium renderizza in OfflineAudioContext due toni distinti (440 Hz e
 * 660 Hz) attraverso la stessa curva di fade-out usata da `Song` e lo stesso
 * fade-in dell'anteprima. Il PCM renderizzato viene poi analizzato a campioni:
 * nessun picco oltre la sorgente, discesa monotona in dB durante il fade-out,
 * silenzio di respiro non più lungo della pausa + 200 ms, nessuna
 * sovrapposizione fra i due brani. `framesOver50 = 0` resta misurato sul
 * browser vero da `e2e/musica-storpiatura.spec.ts`.
 */
test('NF-02: la forma d’onda registrata non ha picchi, scende monotona e non sovrappone i brani', async () => {
  const fadeOut = GAME_TIMINGS.MUSIC.fadeOutSeconds;
  const breath = GAME_TIMINGS.MUSIC.breathSeconds;
  const fadeIn = GAME_TIMINGS.MUSIC.fadeInSeconds;
  const curve = Array.from(curvaFadeOutDb(0));
  const sampleRate = 48000;
  const totalSeconds = fadeOut + breath + fadeIn + 0.8;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const pcm = await page.evaluate(async ({
      sampleRate,
      totalSeconds,
      fadeOut,
      breath,
      fadeIn,
      curve,
    }) => {
      const frames = Math.ceil(sampleRate * totalSeconds);
      const ctx = new OfflineAudioContext(1, frames, sampleRate);
      const tone = (freq, seconds, amp) => {
        const buffer = ctx.createBuffer(1, Math.ceil(sampleRate * seconds), sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = Math.sin((2 * Math.PI * freq * i) / sampleRate) * amp;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        return source;
      };

      const out = ctx.destination;

      // Brano A: 440 Hz, fade-out lineare in dB con la curva vera di Song.
      const gainA = ctx.createGain();
      gainA.gain.setValueAtTime(curve[0], 0);
      gainA.gain.setValueCurveAtTime(Float32Array.from(curve), 0, fadeOut);
      const sourceA = tone(440, fadeOut, 0.35);
      sourceA.connect(gainA);
      gainA.connect(out);
      sourceA.start(0);

      // Respiro: silenzio fino all'ingresso del brano B.
      const startB = fadeOut + breath;
      const gainB = ctx.createGain();
      gainB.gain.setValueAtTime(0, startB);
      gainB.gain.linearRampToValueAtTime(1, startB + fadeIn);
      const sourceB = tone(660, fadeIn + 0.8, 0.35);
      sourceB.connect(gainB);
      gainB.connect(out);
      sourceB.start(startB);

      const rendered = await ctx.startRendering();
      return Array.from(rendered.getChannelData(0));
    }, { sampleRate, totalSeconds, fadeOut, breath, fadeIn, curve });

    assert.ok(pcm.length > sampleRate * totalSeconds - 10, 'PCM renderizzato vuoto');

    const db = (value) => 20 * Math.log10(Math.max(value, 1e-9));
    const peak = pcm.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    assert.ok(peak <= 0.36, `picco oltre la sorgente: ${peak.toFixed(4)}`);
    assert.ok(peak > 0.3, `sorgente non resa: ${peak.toFixed(4)}`);

    // 1) Discesa monotona del livello durante il fade-out (finestre da 50 ms).
    const win = Math.round(sampleRate * 0.05);
    const fadeFrames = Math.round(sampleRate * fadeOut);
    const livelli = [];
    for (let start = 0; start + win <= fadeFrames; start += win) {
      let somma = 0;
      for (let i = start; i < start + win; i += 1) somma += pcm[i] * pcm[i];
      livelli.push(db(Math.sqrt(somma / win)));
    }
    assert.ok(livelli.length >= 30, `finestre fade insufficienti: ${livelli.length}`);
    for (let i = 1; i < livelli.length; i += 1) {
      assert.ok(
        livelli[i] <= livelli[i - 1] + 0.12,
        `fade non monotono alla finestra ${i}: ${livelli[i - 1].toFixed(2)} → ${livelli[i].toFixed(2)} dB`,
      );
    }
    // La pendenza in dB è quella dichiarata: retta da 0 a FADE_OUT_FLOOR_DB.
    const pendenze = livelli.slice(1).map((valore, index) => valore - livelli[index]);
    const pendenzaMedia = pendenze.reduce((a, b) => a + b, 0) / pendenze.length;
    const attesa = (FADE_OUT_FLOOR_DB / fadeOut) * 0.05;
    assert.ok(
      Math.abs(pendenzaMedia - attesa) < 0.75,
      `pendenza fade ${pendenzaMedia.toFixed(2)} dB/50ms, attesa ${attesa.toFixed(2)}`,
    );
    assert.ok(livelli.at(-1) < -40, `il fade non arriva in fondo: ${livelli.at(-1).toFixed(2)} dB`);

    // 2) Silenzio massimo: il respiro, con tolleranza 200 ms.
    let longestSilence = 0;
    let current = 0;
    for (const sample of pcm) {
      if (Math.abs(sample) < 1e-6) {
        current += 1;
        if (current > longestSilence) longestSilence = current;
      } else {
        current = 0;
      }
    }
    const longestSeconds = longestSilence / sampleRate;
    assert.ok(
      longestSeconds <= breath + 0.2,
      `silenzio di ${longestSeconds.toFixed(3)} s oltre la pausa prevista (${breath} s + 0,2 s)`,
    );
    assert.ok(
      longestSeconds >= breath - 0.05,
      `pausa di respiro troppo corta: ${longestSeconds.toFixed(3)} s invece di ${breath} s`,
    );

    // 3) Nessuna sovrapposizione: energia a 440 Hz e 660 Hz mai insieme.
    const energia = (start, length, freq) => {
      let re = 0;
      let im = 0;
      for (let i = 0; i < length; i += 1) {
        const t = (start + i) / sampleRate;
        const x = pcm[start + i] ?? 0;
        re += x * Math.cos(2 * Math.PI * freq * t);
        im -= x * Math.sin(2 * Math.PI * freq * t);
      }
      return (2 * Math.sqrt(re * re + im * im)) / length;
    };
    // 50 ms = 22 cicli esatti a 440 Hz e 33 a 660 Hz: nessuna perdita spettrale.
    const step = Math.round(sampleRate * 0.05);
    const startBFrame = Math.round(sampleRate * (fadeOut + breath));
    const fineA = Math.round(sampleRate * fadeOut);
    for (let start = 0; start + step <= pcm.length; start += step) {
      const a = energia(start, step, 440);
      const b = energia(start, step, 660);
      assert.ok(
        !(a > 0.002 && b > 0.002),
        `sovrapposizione a ${(start / sampleRate).toFixed(3)} s: 440=${a.toFixed(4)} 660=${b.toFixed(4)}`,
      );
      const centro = start + step / 2;
      // Il brano A resta misurabile nella prima parte del fade; in coda è
      // sotto la soglia di sovrapposizione (e infatti non deve più esserci).
      if (start / sampleRate < 1.0) assert.ok(a > 0.004, `brano A assente a ${(start / sampleRate).toFixed(2)} s`);
      if (centro > startBFrame + step && centro > startBFrame + sampleRate * fadeIn + step) {
        assert.ok(b > 0.01, `brano B assente a ${(start / sampleRate).toFixed(2)} s`);
      }
    }
    // Il brano B parte solo dopo il respiro: prima del suo inizio niente 660 Hz.
    for (let start = 0; start + step <= startBFrame; start += step) {
      const b = energia(start, step, 660);
      assert.ok(b < 0.002, `brano B anticipato a ${(start / sampleRate).toFixed(3)} s (${b.toFixed(4)})`);
    }

    // 4) Fade-in di 0,3 s: metà rampa a metà tempo, livello pieno dopo 0,3 s.
    const rms660 = (t) => {
      const start = Math.round(sampleRate * t);
      let somma = 0;
      for (let i = 0; i < step; i += 1) somma += (pcm[start + i] ?? 0) ** 2;
      return Math.sqrt(somma / step);
    };
    const inizioB = fadeOut + breath;
    const meta = rms660(inizioB + fadeIn / 2);
    const pieno = rms660(inizioB + fadeIn + 0.1);
    assert.ok(
      meta > pieno * 0.35 && meta < pieno * 0.75,
      `fade-in non lineare a metà: meta=${meta.toFixed(4)} pieno=${pieno.toFixed(4)}`,
    );
  } finally {
    await browser.close();
  }
});
