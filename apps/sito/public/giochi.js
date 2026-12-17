/*
 * Filtri, indice, frecce e tastiera della pagina Giochi e bonus.
 *
 * Progressivo: senza JavaScript il foglio di stile lascia le schede in una
 * griglia verticale e il `<noscript>` spiega che i filtri non sono attivi.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');

  const carosello = document.getElementById('carosello');
  const stato = document.getElementById('filtro-stato');
  if (!carosello || !stato) return;

  const schede = Array.from(document.querySelectorAll('.scheda-gioco'));
  const filtriTipo = Array.from(document.querySelectorAll('[data-filtro-tipo]'));
  const filtriAtto = Array.from(document.querySelectorAll('[data-filtro-atto]'));
  const frecce = Array.from(document.querySelectorAll('[data-scorri]'));
  const indice = document.querySelector('.giochi-indice');
  const linkIndice = Array.from(document.querySelectorAll('.indice-voci a[data-indice]'));

  const movimentoRidotto = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const comportamento = () => (movimentoRidotto() ? 'auto' : 'smooth');

  let tipo = 'tutti';
  let atto = '';

  function etichettaTipo() {
    if (tipo === 'gioco') return 'Giochi';
    if (tipo === 'bonus') return 'Bonus';
    return 'Tutti';
  }

  function etichettaAtto() {
    return atto ? `Atto ${atto}` : 'Tutti gli atti';
  }

  function aggiornaFrecce() {
    const visibili = schede.filter((scheda) => !scheda.hidden);
    const inizio = carosello.scrollLeft <= 2;
    const fine = carosello.scrollLeft + carosello.clientWidth >= carosello.scrollWidth - 2;
    for (const freccia of frecce) {
      const direzione = Number(freccia.dataset.scorri);
      if (!visibili.length) {
        freccia.disabled = true;
      } else if (direzione < 0) {
        freccia.disabled = inizio;
      } else {
        freccia.disabled = fine;
      }
    }
  }

  function aggiornaInVista() {
    const { visibili, indice: posizione } = schedaPiuVicina();
    const attiva = posizione >= 0 ? visibili[posizione] : null;
    for (const scheda of schede) {
      scheda.classList.toggle('in-vista', scheda === attiva);
    }
    for (const link of linkIndice) {
      if (attiva && attiva.id === `gioco-${link.dataset.indice}`) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  let frameInVista = 0;
  function pianificaInVista() {
    if (frameInVista) return;
    frameInVista = window.requestAnimationFrame(() => {
      frameInVista = 0;
      aggiornaInVista();
    });
  }

  function applicaFiltri() {
    let visibili = 0;
    for (const scheda of schede) {
      const okTipo = tipo === 'tutti' || scheda.dataset.tipo === tipo;
      const atti = (scheda.dataset.atti || '').split(' ').filter(Boolean);
      const okAtto = !atto || atti.includes(atto);
      const mostra = okTipo && okAtto;
      scheda.hidden = !mostra;
      if (mostra) visibili += 1;
    }
    stato.textContent = `${visibili} ${visibili === 1 ? 'scheda' : 'schede'} · ${etichettaTipo()} · ${etichettaAtto()}`;
    carosello.scrollLeft = 0;
    aggiornaFrecce();
    aggiornaInVista();
  }

  for (const bottone of filtriTipo) {
    bottone.addEventListener('click', () => {
      tipo = bottone.dataset.filtroTipo || 'tutti';
      for (const altro of filtriTipo) {
        altro.setAttribute('aria-pressed', String(altro === bottone));
      }
      applicaFiltri();
    });
  }

  for (const bottone of filtriAtto) {
    bottone.addEventListener('click', () => {
      atto = bottone.dataset.filtroAtto || '';
      for (const altro of filtriAtto) {
        altro.setAttribute('aria-pressed', String(altro === bottone));
      }
      applicaFiltri();
    });
  }

  function schedaPiuVicina() {
    const visibili = schede.filter((scheda) => !scheda.hidden);
    if (!visibili.length) return { visibili, indice: -1 };
    const rectCarosello = carosello.getBoundingClientRect();
    const centro = rectCarosello.left + carosello.clientWidth / 2;
    let indice = 0;
    let distanzaMinima = Infinity;
    visibili.forEach((scheda, posizione) => {
      const rect = scheda.getBoundingClientRect();
      const distanza = Math.abs(rect.left + rect.width / 2 - centro);
      if (distanza < distanzaMinima) {
        distanzaMinima = distanza;
        indice = posizione;
      }
    });
    return { visibili, indice };
  }

  function scorriA(scheda, orizzontale) {
    const rectCarosello = carosello.getBoundingClientRect();
    const rectScheda = scheda.getBoundingClientRect();
    const inizio = carosello.scrollLeft + (rectScheda.left - rectCarosello.left);
    const destinazione = inizio + rectScheda.width / 2 - carosello.clientWidth / 2;
    carosello.scrollTo({
      left: Math.max(0, destinazione),
      behavior: comportamento(),
    });
    if (!orizzontale) {
      const altezzaIndice = indice ? indice.getBoundingClientRect().height : 0;
      const alto = window.scrollY + rectScheda.top - altezzaIndice - 16;
      window.scrollTo({ top: Math.max(0, alto), behavior: comportamento() });
    }
  }

  function scorri(direzione) {
    const { visibili, indice: posizione } = schedaPiuVicina();
    if (posizione < 0) return;
    const prossima = Math.max(0, Math.min(visibili.length - 1, posizione + direzione));
    if (prossima === posizione) return;
    scorriA(visibili[prossima], true);
  }

  for (const freccia of frecce) {
    freccia.addEventListener('click', () => scorri(Number(freccia.dataset.scorri)));
  }

  carosello.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowRight') {
      evento.preventDefault();
      scorri(1);
    } else if (evento.key === 'ArrowLeft') {
      evento.preventDefault();
      scorri(-1);
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      const { visibili } = schedaPiuVicina();
      if (visibili.length) scorriA(visibili[0], true);
    } else if (evento.key === 'End') {
      evento.preventDefault();
      const { visibili } = schedaPiuVicina();
      if (visibili.length) scorriA(visibili[visibili.length - 1], true);
    }
  });

  carosello.addEventListener('scroll', () => {
    aggiornaFrecce();
    pianificaInVista();
  }, { passive: true });
  window.addEventListener('resize', () => {
    aggiornaFrecce();
    aggiornaInVista();
  });

  for (const link of document.querySelectorAll('.giochi-indice a[data-indice]')) {
    link.addEventListener('click', (evento) => {
      const slug = link.dataset.indice || '';
      const scheda = document.getElementById(`gioco-${slug}`);
      if (!scheda) return;
      evento.preventDefault();
      // L'indice mostra sempre la scheda scelta, anche se un filtro la nasconde.
      if (scheda.hidden || tipo !== 'tutti' || atto !== '') {
        tipo = 'tutti';
        atto = '';
        for (const bottone of filtriTipo) {
          bottone.setAttribute('aria-pressed', String(bottone.dataset.filtroTipo === 'tutti'));
        }
        for (const bottone of filtriAtto) {
          bottone.setAttribute('aria-pressed', String(bottone.dataset.filtroAtto === ''));
        }
        applicaFiltri();
      }
      scorriA(scheda, false);
      scheda.focus({ preventScroll: true });
      if (window.history.replaceState) {
        window.history.replaceState(null, '', `#gioco-${slug}`);
      }
    });
  }

  applicaFiltri();
})();
