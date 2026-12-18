'use strict';

/*
 * Interfaccia del Launcher. Tutto passa da `window.quizzone` (preload):
 * il renderer non ha Node e non chiama il sito. Lo stato che riceve non
 * contiene mai il token del dispositivo né il segreto di regia.
 */
(() => {
  const api = window.quizzone;
  const $ = (id) => document.getElementById(id);
  let stato = null;
  let occupato = false;

  const versa = {
    attesa: '—',
  };

  function formattaByte(byte) {
    if (!Number.isFinite(byte) || byte <= 0) return '0 MB';
    if (byte >= 1e9) return `${(byte / 1e9).toFixed(1)} GB`;
    if (byte >= 10e6) return `${Math.round(byte / 1e6)} MB`;
    return `${(byte / 1e6).toFixed(1)} MB`;
  }

  function formattaData(secondi) {
    if (!Number.isFinite(Number(secondi)) || Number(secondi) <= 0) return '—';
    try {
      return new Date(Number(secondi) * 1000).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return '—';
    }
  }

  function errore(messaggio) {
    const riquadro = $('errore');
    riquadro.textContent = messaggio || 'Errore';
    riquadro.hidden = false;
  }

  function pulisciErrore() {
    const riquadro = $('errore');
    riquadro.hidden = true;
    riquadro.textContent = '';
  }

  function nota(messaggio) {
    $('nota').textContent = messaggio || '';
  }

  function applica(risposta) {
    if (!risposta?.ok) {
      errore(risposta?.errore || 'Operazione non riuscita.');
      return false;
    }
    if (risposta.stato) {
      stato = risposta.stato;
      disegna();
    }
    return true;
  }

  async function esegui(promessa, attesa = 'Operazione in corso…') {
    occupato = true;
    disegna();
    nota(attesa);
    try {
      pulisciErrore();
      applica(await promessa);
    } catch (eccezione) {
      errore(eccezione?.message || 'Operazione non riuscita.');
    } finally {
      occupato = false;
      disegna();
    }
  }

  function disegna() {
    if (!stato) return;
    $('versione').textContent = `versione ${stato.versione}`;
    $('kit-codice').textContent = stato.kit?.code || '—';
    $('kit-dispositivo').textContent = stato.kit?.deviceId ? `${stato.kit.deviceId.slice(0, 8)}…` : '—';
    $('kit-token').textContent = stato.kit?.tokenScade ? `fino al ${formattaData(stato.kit.tokenScade)}` : '—';
    $('codice').value = stato.kit?.code || '';

    const corpo = $('pacchetti');
    corpo.replaceChildren();
    if (!stato.manifest?.packages?.length) {
      const riga = document.createElement('tr');
      const cella = document.createElement('td');
      cella.colSpan = 4;
      cella.textContent = 'Nessun manifest: attiva il kit.';
      riga.append(cella);
      corpo.append(riga);
    } else {
      for (const pacchetto of stato.manifest.packages) {
        const riga = document.createElement('tr');
        const nome = document.createElement('td');
        nome.textContent = pacchetto.name || pacchetto.id;
        if (!pacchetto.required) {
          const tag = document.createElement('span');
          tag.className = 'mono';
          tag.textContent = ' · facoltativo';
          nome.append(tag);
        }
        const contenuto = document.createElement('td');
        contenuto.textContent = pacchetto.what || '—';
        const peso = document.createElement('td');
        peso.className = 'num';
        peso.textContent = formattaByte(pacchetto.bytes);
        const file = document.createElement('td');
        file.className = 'num';
        file.textContent = String(pacchetto.files ?? 0);
        riga.append(nome, contenuto, peso, file);
        corpo.append(riga);
      }
    }
    $('manifest-nota').textContent = stato.manifest
      ? `Versione ${stato.manifest.version} · ${formattaByte(stato.manifest.totalBytes)} dichiarati`
      : '—';

    const controlli = $('controlli');
    controlli.replaceChildren();
    if (!stato.preflight?.checks?.length) {
      const voce = document.createElement('li');
      voce.className = 'manuale';
      voce.textContent = 'Pre-volo non ancora eseguito.';
      controlli.append(voce);
    } else {
      for (const check of stato.preflight.checks) {
        const voce = document.createElement('li');
        voce.className = check.stato;
        const titolo = document.createElement('strong');
        titolo.textContent = check.titolo;
        const testo = document.createElement('span');
        testo.textContent = check.dettaglio;
        voce.append(titolo, testo);
        controlli.append(voce);
      }
    }
    $('audio').checked = Boolean(stato.conferme?.audio);
    $('preflight-nota').textContent = stato.preflight
      ? stato.preflight.pronto
        ? 'Pre-volo superato: GIOCA è acceso.'
        : `GIOCA spento · ${stato.preflight.bloccanti.map((c) => c.titolo).join(', ')}`
      : '—';

    $('attiva').disabled = occupato || $('codice').value.trim().length !== 6;
    $('scarica').disabled = occupato || !stato.kit?.code || !stato.manifest;
    $('ripara').disabled = occupato || !stato.kit?.code || !stato.manifest;
    $('avvia').disabled = occupato || !stato.gate?.ok;
    $('preflight').disabled = occupato || !stato.servizi?.server;
    $('gioca').disabled = occupato || !stato.preflight?.pronto;
    $('ferma').disabled = occupato || (!stato.servizi?.server && !stato.servizi?.relay);
    $('apri-regia').disabled = !stato.codiceRegia?.code;
    $('prova-audio').disabled = !stato.servizi?.server;

    const qrGiocatori = $('qr-giocatori');
    if (stato.qr?.giocatori?.dataUrl) {
      qrGiocatori.src = stato.qr.giocatori.dataUrl;
      qrGiocatori.hidden = false;
      $('url-giocatori').textContent = stato.qr.giocatori.url;
    } else {
      qrGiocatori.removeAttribute('src');
      qrGiocatori.hidden = true;
      $('url-giocatori').textContent = 'Avvia il server per generare il QR.';
    }
    const qrRegia = $('qr-regia');
    if (stato.qr?.regia?.dataUrl) {
      qrRegia.src = stato.qr.regia.dataUrl;
      qrRegia.hidden = false;
      $('url-regia').textContent = stato.qr.regia.url;
      $('codice-regia').textContent = stato.codiceRegia?.code || stato.qr.regia.code || '—';
    } else {
      qrRegia.removeAttribute('src');
      qrRegia.hidden = true;
      $('url-regia').textContent = stato.qr?.regia?.errore || 'La TV deve essere in lobby.';
      $('codice-regia').textContent = '—';
    }

    const lan = $('lan');
    lan.replaceChildren();
    if (stato.rete?.length) {
      for (const voceRete of stato.rete) {
        const voce = document.createElement('li');
        voce.textContent = `${voceRete.indirizzo} · ${voceRete.url}`;
        lan.append(voce);
      }
    } else {
      const voce = document.createElement('li');
      voce.textContent = 'Nessun IP privato rilevato: usa il tunnel.';
      lan.append(voce);
    }
    $('nota-rete').textContent = stato.qr?.giocatori?.url?.startsWith('https://')
      ? 'Tunnel attivo: i telefoni possono usare anche i dati mobili.'
      : 'Senza tunnel, i telefoni devono stare sulla stessa Wi-Fi del PC.';

    const avvisi = $('avvisi');
    avvisi.replaceChildren();
    if (!stato.avvisi?.length) {
      const voce = document.createElement('li');
      voce.textContent = 'Nessun avviso.';
      avvisi.append(voce);
    } else {
      for (const avviso of stato.avvisi.slice(-8)) {
        const voce = document.createElement('li');
        voce.textContent = avviso.messaggio;
        avvisi.append(voce);
      }
    }

    $('stato-servizi').textContent = [
      `server ${stato.servizi?.server ? 'acceso' : 'spento'}`,
      `tunnel ${stato.servizi?.relay?.attivo ? 'acceso' : 'spento'}`,
      `sospensione ${stato.servizi?.sospensione ? 'bloccata' : 'libera'}`,
    ].join(' · ');
  }

  async function carica() {
    if (!api) {
      errore('Questa pagina va aperta dal Launcher Electron, non dal browser.');
      return;
    }
    try {
      applica(await api.stato());
    } catch (eccezione) {
      errore(eccezione?.message || 'Il Launcher non risponde.');
    }
  }

  function collega() {
    if (!api) return;
    $('form-kit').addEventListener('submit', (evento) => {
      evento.preventDefault();
      const codice = $('codice').value.trim().toUpperCase();
      if (codice.length !== 6) {
        errore('Il codice kit ha 6 caratteri.');
        return;
      }
      if (!/^[A-Z2-9]{6}$/.test(codice)) {
        errore(
          'Il codice kit non contiene 0 né 1: non è il codice a 6 cifre dell’e-mail. Quello va inserito sul sito, che poi mostra il codice kit.',
        );
        return;
      }
      void esegui(api.attiva(codice), 'Scambio del codice con il sito…');
    });
    $('codice').addEventListener('input', () => {
      // Accetta anche 0 e 1 mentre si digita: il codice kit non li usa, ma
      // l'errore va spiegato, non fatto sparire sotto le dita.
      $('codice').value = $('codice').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      $('attiva').disabled = occupato || $('codice').value.length !== 6;
    });
    $('scarica').addEventListener('click', () => void esegui(api.scarica(), 'Download e verifica dei pacchetti…'));
    $('ripara').addEventListener('click', () => void esegui(api.ripara(), 'Controllo e riparazione dei file…'));
    $('avvia').addEventListener('click', () => void esegui(api.avvia(), 'Avvio del server e del tunnel…'));
    $('preflight').addEventListener('click', () => void esegui(api.preflight(), 'Rifaccio i controlli…'));
    $('gioca').addEventListener('click', () => void esegui(api.gioca(), 'Apro la TV…'));
    $('ferma').addEventListener('click', () => void esegui(api.ferma(), 'Fermo server e tunnel…'));
    $('audio').addEventListener('change', () => void esegui(api.confermaAudio($('audio').checked), 'Aggiorno il pre-volo…'));
    $('prova-audio').addEventListener('click', () => {
      void api.provaAudio();
      nota('Suono di prova inviato al PC. Se la TV è muta, alza il volume o scegli l’uscita giusta, poi riprova.');
    });
    $('apri-regia').addEventListener('click', () => void esegui(api.apriRegia(), 'Apro la regia…'));
    $('diagnostica').addEventListener('click', async () => {
      const risposta = await api.diagnostica();
      if (risposta?.ok) {
        $('esito-aiuto').textContent = `Diagnostica salvata: ${risposta.stato?.json || risposta.json || ''}`;
        nota('Diagnostica pronta: nessun token o e-mail al suo interno.');
      } else {
        errore(risposta?.errore || 'Diagnostica non riuscita.');
      }
    });
    $('backup').addEventListener('click', async () => {
      const risposta = await api.backup();
      if (risposta?.ok) {
        $('esito-aiuto').textContent = `Backup: ${risposta.stato?.cartella || risposta.cartella || ''}`;
      } else {
        errore(risposta?.errore || 'Backup non riuscito.');
      }
    });
    $('cartella').addEventListener('click', () => void api.apriCartella());
    $('sito').addEventListener('click', () => void api.apriSito());
    api.onProgresso((dato) => {
      const totali = Number(dato.totali) || 0;
      const ricevuti = totali ? Math.max(0, Math.min(totali, Number(dato.ricevuti) || 0)) : 0;
      const percento = totali ? Math.round((ricevuti / totali) * 100) : 0;
      const mancano = Math.max(0, totali - ricevuti);
      $('barra').value = percento;
      $('progresso').textContent =
        `${percento}% · ${formattaByte(ricevuti)} / ${formattaByte(totali)} · mancano ${formattaByte(mancano)}`;
    });
  }

  collega();
  void carica();
})();
