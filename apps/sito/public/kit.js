'use strict';

import { rilevaPiattaforma } from './piattaforma.js';

/*
 * La macchina a passi del kit, lato browser.
 *
 * Cosa fa: chiede il codice, lo attiva, controlla il PC, mostra il manifest e
 * prepara il link al Launcher. Cosa NON fa: non scarica i pacchetti e non
 * decide se si gioca. Quello è il Launcher, che verifica gli hash e tiene
 * GIOCA spento finché il manifest non è al 100%.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const config = window.QUIZZONE_SITO || {};
  const SESSIONE = 'quizzone.sito';
  const DISPOSITIVO = 'quizzone.device';

  const state = {
    kit: null,
    device: null,
    token: null,
    email: '',
    os: null,
    arch: null,
    manifest: null,
    turnstile: null,
  };

  const memoria = {
    get(chiave, persistente = false) {
      try {
        return (persistente ? localStorage : sessionStorage).getItem(chiave);
      } catch {
        return null;
      }
    },
    set(chiave, valore, persistente = false) {
      try {
        (persistente ? localStorage : sessionStorage).setItem(chiave, valore);
      } catch {
        /* modalità privata: si continua senza memoria */
      }
    },
    del(chiave, persistente = false) {
      try {
        (persistente ? localStorage : sessionStorage).removeItem(chiave);
      } catch {
        /* niente */
      }
    },
  };

  function formattaByte(byte) {
    if (!Number.isFinite(byte) || byte <= 0) return '0 MB';
    if (byte >= 1e9) return `${(byte / 1e9).toFixed(1)} GB`;
    return `${Math.round(byte / 1e6)} MB`;
  }

  function nota(id, testo, tipo = '') {
    const elemento = $(id);
    if (!elemento) return;
    elemento.textContent = testo;
    elemento.className = `small${tipo ? ` status ${tipo}` : ''}`;
  }

  function segna(chiave, ok, testo) {
    const voce = document.querySelector(`#controlli [data-check="${chiave}"]`);
    if (!voce) return;
    voce.dataset.ok = ok === null ? 'wait' : String(Boolean(ok));
    voce.textContent = testo;
  }

  function passo(numero, stato) {
    const elemento = $(`passo-${numero}`);
    if (elemento) elemento.dataset.state = stato;
  }

  function sblocca(numero) {
    const elemento = $(`passo-${numero}`);
    if (elemento && elemento.dataset.state === 'locked') elemento.dataset.state = 'open';
  }

  function completa(numero) {
    const elemento = $(`passo-${numero}`);
    if (elemento) elemento.dataset.state = 'done';
  }

  function parametri(extra = {}) {
    return new URLSearchParams({
      kit: state.kit || '',
      device: state.device || '',
      token: state.token || '',
      ...extra,
    }).toString();
  }

  async function api(percorso, opzioni = {}) {
    const risposta = await fetch(percorso, {
      headers: {
        accept: 'application/json',
        ...(opzioni.body ? { 'content-type': 'application/json' } : {}),
      },
      ...opzioni,
    });
    const dati = await risposta.json().catch(() => ({}));
    if (!risposta.ok) {
      const errore = new Error(dati.error || `Errore ${risposta.status}`);
      errore.status = risposta.status;
      errore.code = dati.code;
      throw errore;
    }
    return dati;
  }

  function dispositivo() {
    let id = memoria.get(DISPOSITIVO, true);
    if (!/^[a-f0-9]{16,64}$/.test(id || '')) {
      const generato =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID().replaceAll('-', '')
          : [...crypto.getRandomValues(new Uint8Array(16))]
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('');
      id = generato.toLowerCase();
      memoria.set(DISPOSITIVO, id, true);
    }
    return id;
  }

  function salvaSessione() {
    memoria.set(
      SESSIONE,
      JSON.stringify({
        kit: state.kit,
        device: state.device,
        token: state.token,
        email: state.email,
      }),
    );
  }

  function mostraCodiceKit() {
    for (const id of ['codice-kit', 'codice-kit-riepilogo']) {
      const elemento = $(id);
      if (elemento) elemento.textContent = state.kit || '------';
    }
    const box = $('kit-code-box');
    if (box) {
      box.hidden = !state.kit;
      box.classList.toggle('hidden', !state.kit);
    }
  }

  function ripristina() {
    let salvato = null;
    try {
      salvato = JSON.parse(memoria.get(SESSIONE) || 'null');
    } catch {
      salvato = null;
    }
    if (!salvato?.kit || !salvato?.token || !salvato?.device) return;
    state.kit = salvato.kit;
    state.token = salvato.token;
    state.device = salvato.device;
    state.email = salvato.email || '';
    const email = $('email');
    if (email && state.email) email.value = state.email;
    mostraCodiceKit();
    completa(1);
    sblocca(2);
  }

  async function misuraRete() {
    const inizio = performance.now();
    try {
      const risposta = await fetch(`/api/ping-bytes?ts=${Date.now()}`, { cache: 'no-store' });
      if (!risposta.ok) return null;
      const dati = await risposta.arrayBuffer();
      const secondi = (performance.now() - inizio) / 1000;
      if (secondi <= 0) return null;
      return (dati.byteLength * 8) / 1e6 / secondi;
    } catch {
      return null;
    }
  }

  function disegnaManifest(manifest) {
    const corpo = $('tabella-pacchetti')?.querySelector('tbody');
    if (!corpo) return;
    corpo.replaceChildren();
    for (const pacchetto of manifest.packages ?? []) {
      const riga = document.createElement('tr');
      const nome = document.createElement('td');
      nome.textContent = pacchetto.name || pacchetto.id;
      if (!pacchetto.required) {
        const tag = document.createElement('span');
        tag.className = 'tag alt';
        tag.textContent = 'facoltativo';
        nome.append(' ', tag);
      }
      const contenuto = document.createElement('td');
      contenuto.textContent = pacchetto.what || '—';
      const peso = document.createElement('td');
      peso.className = 'num';
      peso.textContent = formattaByte(pacchetto.bytes);
      riga.append(nome, contenuto, peso);
      corpo.append(riga);
    }
    const file = (manifest.packages ?? []).reduce(
      (somma, pacchetto) => somma + (pacchetto.files?.length ?? 0),
      0,
    );
    const totale = $('totale-pacchetti');
    if (totale) {
      totale.textContent = `Totale: ${formattaByte(manifest.totalBytes)} · ${file} file · versione del kit ${manifest.version}`;
    }
  }

  async function caricaLauncher() {
    const link = $('scarica-launcher');
    if (!link || !state.kit || !state.os) return;
    if (!['windows', 'macos', 'linux'].includes(state.os)) {
      nota('info-launcher', 'Il Launcher si scarica dal PC che collegherai alla TV.');
      return;
    }
    if (!state.arch) {
      nota('info-launcher', 'Non riesco a rilevare il processore. Apri il sito con un browser aggiornato sul PC della TV.');
      link.setAttribute('aria-disabled', 'true');
      link.tabIndex = -1;
      return;
    }
    try {
      const dati = await api(`/api/launcher?${parametri({ os: state.os, arch: state.arch })}`);
      link.href = dati.url;
      link.removeAttribute('aria-disabled');
      link.tabIndex = 0;
      link.textContent = `Scarica per ${state.os.toUpperCase()} · ${state.arch.toUpperCase()}`;
      const hash = dati.sha256 ? ` · sha256 ${dati.sha256.slice(0, 12)}…` : '';
      nota('info-launcher', `${formattaByte(dati.bytes)}${hash}`);
    } catch (errore) {
      nota('info-launcher', errore.message || 'Launcher non disponibile per questo sistema.');
      link.setAttribute('aria-disabled', 'true');
      link.tabIndex = -1;
    }
  }

  async function controllaPc() {
    nota('esito-controlli', 'Controllo in corso…');
    const pulsante = $('controlla');
    if (pulsante) pulsante.disabled = true;
    try {
      const target = await rilevaPiattaforma(navigator);
      state.os = target.os;
      state.arch = target.arch;
      if (state.os === 'mobile') {
        segna('os', false, 'Questo è un telefono: il kit si scarica sul PC collegato alla TV.');
        segna('ram', null, 'Memoria: non serve su questo dispositivo');
        segna('rete', null, 'Rete: non serve su questo dispositivo');
        segna('spazio', null, 'Spazio: non serve su questo dispositivo');
        nota('esito-controlli', 'Apri questa pagina dal PC della serata.', 'ko');
        return;
      }
      if (state.os === 'altro') {
        segna('os', false, 'Sistema non riconosciuto: scegli Windows, macOS o Linux dal Launcher.');
      } else {
        segna('os', Boolean(state.arch), state.arch
          ? `Sistema: ${state.os} · processore ${state.arch}`
          : `Sistema: ${state.os} · processore non rilevato (apri il sito in Chrome o Edge aggiornato)`);
      }
      if (!state.arch) {
        nota('esito-controlli', 'Processore non rilevato: per sicurezza non scarichiamo un kit di un altro sistema.', 'ko');
        return;
      }

      const ram = navigator.deviceMemory;
      segna(
        'ram',
        ram ? ram >= 4 : null,
        ram
          ? `Memoria: almeno ${ram} GB${ram >= 4 ? '' : ' (consigliati 8 GB)'}`
          : 'Memoria: il browser non la espone (consigliati 8 GB)',
      );

      const mbps = await misuraRete();
      segna(
        'rete',
        mbps === null ? null : mbps >= 5,
        mbps === null
          ? 'Connessione: non misurata'
          : `Connessione: circa ${mbps.toFixed(0)} Mbit/s${mbps < 5 ? ' (lenta: il download sarà lungo)' : ''}`,
      );

      if (!state.kit || !state.token) {
        nota('esito-controlli', 'Prima attiva il kit con il codice ricevuto.', 'ko');
        return;
      }

      state.manifest = await api(`/api/manifest?${parametri({ os: state.os, arch: state.arch })}`);
      disegnaManifest(state.manifest);

      let liberi = null;
      try {
        const stima = await navigator.storage?.estimate?.();
        if (stima && Number.isFinite(stima.quota) && Number.isFinite(stima.usage)) {
          liberi = stima.quota - stima.usage;
        }
      } catch {
        liberi = null;
      }
      const serve = (state.manifest.totalBytes ?? 0) * 1.3;
      if (liberi === null) {
        segna('spazio', null, `Spazio: servono circa ${formattaByte(serve)} liberi (stima non disponibile nel browser)`);
      } else {
        segna(
          'spazio',
          liberi >= serve,
          `Spazio: servono circa ${formattaByte(serve)} · il browser ne stima ${formattaByte(liberi)} liberi`,
        );
        if (liberi < serve) {
          const avviso = $('avviso-spazio');
          if (avviso) {
            avviso.hidden = false;
            avviso.className = 'notice danger';
            avviso.textContent =
              'Il browser stima poco spazio. Il Launcher controllerà il disco vero prima di scaricare: libera spazio o sposta il kit su un altro disco.';
          }
        }
      }

      completa(2);
      sblocca(3);
      sblocca(4);
      sblocca(5);
      await caricaLauncher();
      nota('esito-controlli', 'Controllo completato: il Launcher rifarà i test veri.', 'ok');
    } catch (errore) {
      if (errore.status === 401) {
        nota('esito-controlli', 'Sessione scaduta: riattiva il kit con un nuovo codice.', 'ko');
        state.kit = null;
        state.token = null;
        memoria.del(SESSIONE);
        passo(1, 'open');
      } else {
        nota('esito-controlli', errore.message || 'Controllo non riuscito.', 'ko');
      }
    } finally {
      if (pulsante) pulsante.disabled = false;
    }
  }

  async function inviaCodice(evento) {
    evento.preventDefault();
    const email = $('email')?.value.trim() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      nota('esito-email', 'Scrivi un indirizzo e-mail valido.', 'ko');
      return;
    }
    const pulsante = $('invia-codice');
    if (pulsante) pulsante.disabled = true;
    nota('esito-email', 'Invio…');
    try {
      await api('/api/request-code', {
        method: 'POST',
        body: JSON.stringify({ email, turnstileToken: state.turnstile }),
      });
      state.email = email;
      nota('esito-email', 'Fatto: controlla la posta (anche lo spam).', 'ok');
      const box = $('codice-box');
      if (box) {
        box.classList.remove('hidden');
        box.hidden = false;
      }
      $('codice')?.focus();
    } catch (errore) {
      nota('esito-email', errore.message || 'Non riesco a inviare il codice.', 'ko');
    } finally {
      // Il token Turnstile è monouso: dopo ogni tentativo il widget va azzerato.
      if (window.turnstile && config.turnstileSiteKey) {
        state.turnstile = null;
        window.turnstile.reset();
      }
      if (pulsante) pulsante.disabled = false;
    }
  }

  async function attiva() {
    const codice = ($('codice')?.value || '').replace(/\D/g, '');
    if (codice.length !== 6) {
      nota('esito-codice', 'Il codice ha 6 cifre.', 'ko');
      return;
    }
    if (!state.email) {
      nota('esito-codice', 'Scrivi prima l’e-mail e richiedi il codice.', 'ko');
      return;
    }
    const pulsante = $('attiva');
    if (pulsante) pulsante.disabled = true;
    nota('esito-codice', 'Attivazione…');
    try {
      state.device = dispositivo();
      const esito = await api('/api/activate', {
        method: 'POST',
        body: JSON.stringify({
          email: state.email,
          code: codice,
          deviceId: state.device,
          deviceName: 'Browser del sito',
        }),
      });
      state.kit = esito.kitCode;
      state.token = esito.deviceToken;
      salvaSessione();
      mostraCodiceKit();
      completa(1);
      sblocca(2);
      nota(
        'esito-codice',
        `Kit attivo su questo dispositivo (${esito.devices} di ${esito.maxDevices}). Ora controlla il PC.`,
        'ok',
      );
    } catch (errore) {
      nota('esito-codice', errore.message || 'Attivazione non riuscita.', 'ko');
    } finally {
      if (pulsante) pulsante.disabled = false;
    }
  }

  function montaTurnstile() {
    if (!config.turnstileSiteKey) return;
    const contenitore = $('turnstile');
    if (!contenitore) return;
    contenitore.removeAttribute('aria-hidden');
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!window.turnstile) return;
      window.turnstile.render(contenitore, {
        sitekey: config.turnstileSiteKey,
        theme: 'light',
        callback: (token) => {
          state.turnstile = token;
        },
        'error-callback': () => {
          state.turnstile = null;
        },
      });
    };
    document.head.append(script);
  }

  function init() {
    ripristina();
    mostraCodiceKit();
    montaTurnstile();
    $('form-email')?.addEventListener('submit', inviaCodice);
    $('attiva')?.addEventListener('click', attiva);
    $('controlla')?.addEventListener('click', controllaPc);
    const codice = $('codice');
    codice?.addEventListener('input', () => {
      codice.value = codice.value.replace(/[^0-9]/g, '').slice(0, 6);
    });
    codice?.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter') {
        evento.preventDefault();
        attiva();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
