/**
 * I giocattoli di attesa: oggetti fisici di carta e inchiostro.
 *
 * Ogni giocattolo disegna dentro `.attesa-palco`, riceve un tocco facoltativo
 * e si distrugge in un frame (`distruggi()`): fine del canvas, fine del rAF,
 * fine dei timer. Le librerie pesanti entrano con `import()` solo qui.
 */
import {
  type AttesaTinta,
  generatoreSeme,
  hashSeme,
  type GiocattoloId,
} from './attesa-catalogo';
import { rigaDaScrivere } from './attese-testi';
import { vibra as vibraAptica } from '../../../core/services/haptics';

export interface OpzioniGiocattolo {
  tinta: AttesaTinta;
  ridotto: boolean;
  debole: boolean;
  seme?: string | number | null;
}

export interface GiocattoloVivo {
  tocco(): void;
  distruggi(): void;
}

const TINTA_VAR: Record<AttesaTinta, string> = {
  acid: '--acid',
  tomato: '--tomato',
  mustard: '--mustard',
  cobalt: '--cobalt',
  mint: '--mint',
};

function colore(nome: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  return v || '#15150f';
}

interface Palette {
  coal: string;
  carta: string;
  tinta: string;
}

function palette(tinta: AttesaTinta): Palette {
  return {
    coal: colore('--coal'),
    carta: colore('--paper-hi'),
    tinta: colore(TINTA_VAR[tinta]),
  };
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe?: string,
  testo?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (classe) node.className = classe;
  if (testo != null) node.textContent = testo;
  return node;
}

function vibra(ms: number): void {
  // Android vibra; su iPhone il tick arriva dall'interruttore nel template.
  vibraAptica(ms);
}

/**
 * Un solo orologio a 30 fps, fermo quando la pagina è nascosta.
 * Nessun `getBoundingClientRect` dentro il ciclo.
 */
function orologio(passo: (dt: number) => void): { stop(): void } {
  let raf = 0;
  let ultimo = 0;
  const FRAME = 1000 / 30;
  const tick = (t: number): void => {
    raf = requestAnimationFrame(tick);
    if (document.hidden) {
      ultimo = t;
      return;
    }
    if (!ultimo) ultimo = t;
    if (t - ultimo < FRAME) return;
    const dt = Math.min(50, t - ultimo);
    ultimo = t;
    passo(dt);
  };
  raf = requestAnimationFrame(tick);
  return {
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}

function semeDi(opts: OpzioniGiocattolo, extra: string): () => number {
  const seme = opts.seme != null ? `${opts.seme}:${extra}` : `${Math.random()}:${extra}`;
  return generatoreSeme(hashSeme(seme));
}

function preparaPalco(host: HTMLElement): void {
  host.replaceChildren();
}

function creaTela(host: HTMLElement): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
} | null {
  const w = Math.max(180, host.clientWidth || 300);
  const h = Math.max(80, host.clientHeight || 120);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = el('canvas', 'attesa-tela');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);
  host.replaceChildren(canvas);
  return { canvas, ctx, w, h };
}

function disegnaCerchio(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  riempi: string,
  bordo: string,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = riempi;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = bordo;
  ctx.stroke();
}

function disegnaTimbro(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  riempi: string,
  bordo: string,
): void {
  ctx.fillStyle = riempi;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 2;
  ctx.strokeStyle = bordo;
  ctx.strokeRect(x, y, w, h);
}

/* ------------------------------------------------------------------ Timbro */

function timbro(host: HTMLElement, opts: OpzioniGiocattolo): GiocattoloVivo {
  const random = semeDi(opts, 'timbro');
  const parole = ['PRONTO', 'ATTENDI', 'SEI DENTRO'];
  const radice = el('div', 'g-timbro');
  const schizzo = el('span', 'g-timbro-schizzo');
  const corpo = el('div', 'g-timbro-corpo');
  const testo = el('span', 'g-timbro-testo', parole[Math.floor(random() * parole.length)]);
  corpo.append(testo);
  radice.append(schizzo, corpo);
  host.replaceChildren(radice);
  let n = 0;
  const batti = (): void => {
    n += 1;
    radice.classList.remove('g-timbro-botta');
    // riavvia l'animazione in un frame: un tocco = un colpo
    void radice.offsetWidth;
    radice.style.setProperty('--rot', `${Math.round(random() * 24 - 12)}deg`);
    radice.classList.add('g-timbro-botta');
    vibra(14);
  };
  if (!opts.ridotto) batti();
  return {
    tocco: () => {
      if (opts.ridotto) {
        testo.textContent = parole[n % parole.length];
      }
      batti();
    },
    distruggi: () => {
      host.replaceChildren();
    },
  };
}

/* --------------------------------------------------------------- Tabellone */

function tabellone(host: HTMLElement): GiocattoloVivo {
  const radice = el('div', 'g-tabellone');
  const righe = ['SQUADRE', '4', 'PRONTE'].map((testo) => {
    const riga = el('div', 'g-flap');
    riga.append(el('span', 'g-flap-testo', testo));
    return riga;
  });
  radice.append(...righe);
  host.replaceChildren(radice);
  let giri = 0;
  const gira = (riga: HTMLElement): void => {
    const testo = riga.querySelector('span');
    if (!testo) return;
    riga.classList.remove('g-flap-gira');
    void riga.offsetWidth;
    riga.classList.add('g-flap-gira');
    if (riga === righe[1]) testo.textContent = String(1 + Math.floor(Math.random() * 9));
    else if (riga === righe[2]) testo.textContent = giri % 2 ? 'PRONTE' : 'IN ATTESA';
  };
  return {
    tocco: () => {
      giri += 1;
      gira(righe[giri % 2 === 0 ? 2 : 1]);
      vibra(10);
    },
    distruggi: () => host.replaceChildren(),
  };
}

/* ------------------------------------------------------------ Culla Newton */

function culla(host: HTMLElement): GiocattoloVivo {
  const radice = el('div', 'g-culla');
  for (let i = 0; i < 5; i++) {
    const palla = el('div', 'g-culla-palla');
    palla.style.setProperty('--i', String(i));
    radice.append(palla);
  }
  host.replaceChildren(radice);
  let giro = 0;
  const spingi = (): void => {
    const palla = radice.children[giro % 5] as HTMLElement | undefined;
    giro += 1;
    if (!palla) return;
    palla.classList.remove('g-culla-su');
    void palla.offsetWidth;
    palla.classList.add('g-culla-su');
    vibra(10);
  };
  spingi();
  return {
    tocco: spingi,
    distruggi: () => host.replaceChildren(),
  };
}

/* -------------------------------------------------------- Macchina da scrivere */

function macchina(host: HTMLElement, opts: OpzioniGiocattolo): GiocattoloVivo {
  const random = semeDi(opts, 'macchina');
  const radice = el('div', 'g-macchina');
  const foglio = el('div', 'g-macchina-foglio');
  const riga = el('p', 'g-macchina-riga');
  const cursore = el('span', 'g-macchina-cursore');
  foglio.append(riga, cursore);
  radice.append(foglio, el('div', 'g-macchina-tasti'));
  host.replaceChildren(radice);

  const frase = rigaDaScrivere(random);
  let posizione = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scrivi = (): void => {
    if (posizione <= frase.length) {
      riga.textContent = frase.slice(0, posizione);
      posizione += 1;
      if (!opts.ridotto) timer = setTimeout(scrivi, 55 + Math.random() * 45);
    }
  };
  if (opts.ridotto) riga.textContent = frase;
  else timer = setTimeout(scrivi, 250);

  return {
    tocco: () => {
      if (posizione < frase.length) {
        posizione = Math.min(frase.length, posizione + 3);
        riga.textContent = frase.slice(0, posizione);
      } else {
        posizione = 0;
        riga.textContent = '';
        if (!opts.ridotto) timer = setTimeout(scrivi, 40);
      }
      vibra(8);
    },
    distruggi: () => {
      if (timer) clearTimeout(timer);
      host.replaceChildren();
    },
  };
}

/* --------------------------------------------------------------------- Dadi */

const PIP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function dado(valore: number): HTMLElement {
  const d = el('div', 'g-dado');
  for (let i = 0; i < 9; i++) {
    const pip = el('i', 'g-pip');
    if (PIP[valore]?.includes(i)) pip.classList.add('g-pip-on');
    d.append(pip);
  }
  return d;
}

function dadi(host: HTMLElement, opts: OpzioniGiocattolo): GiocattoloVivo {
  const random = semeDi(opts, 'dadi');
  const radice = el('div', 'g-dadi');
  const a = dado(1 + Math.floor(random() * 6));
  const b = dado(1 + Math.floor(random() * 6));
  radice.append(a, b);
  host.replaceChildren(radice);
  const rilancia = (): void => {
    for (const d of [a, b]) {
      const valore = 1 + Math.floor(Math.random() * 6);
      [...d.children].forEach((pip, i) => pip.classList.toggle('g-pip-on', !!PIP[valore]?.includes(i)));
      d.classList.remove('g-dado-roll');
      void d.offsetWidth;
      if (!opts.ridotto) d.classList.add('g-dado-roll');
    }
    vibra(12);
  };
  return {
    tocco: rilancia,
    distruggi: () => host.replaceChildren(),
  };
}

/* ------------------------------------------------------------ Scarabocchio */

type Forma = 'stella' | 'razzo' | 'pizza' | 'gatto' | 'pallone';

function puntiForma(forma: Forma, w: number, h: number): number[][] {
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.36;
  switch (forma) {
    case 'stella': {
      const punti: number[][] = [];
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const raggio = i % 2 === 0 ? r : r * 0.45;
        punti.push([cx + Math.cos(ang) * raggio, cy + Math.sin(ang) * raggio]);
      }
      return punti;
    }
    case 'razzo':
      return [
        [cx, cy - r],
        [cx + r * 0.42, cy + r * 0.25],
        [cx + r * 0.2, cy + r * 0.55],
        [cx - r * 0.2, cy + r * 0.55],
        [cx - r * 0.42, cy + r * 0.25],
      ];
    case 'pizza':
      return [
        [cx, cy - r],
        [cx + r * 0.85, cy + r * 0.6],
        [cx - r * 0.85, cy + r * 0.6],
      ];
    case 'gatto':
      return [
        [cx - r * 0.8, cy + r * 0.6],
        [cx - r * 0.6, cy - r * 0.55],
        [cx - r * 0.15, cy - r * 0.2],
        [cx + r * 0.15, cy - r * 0.2],
        [cx + r * 0.6, cy - r * 0.55],
        [cx + r * 0.8, cy + r * 0.6],
        [cx - r * 0.8, cy + r * 0.6],
      ];
    default:
      return [
        [cx, cy - r],
        [cx + r * 0.8, cy],
        [cx, cy + r],
        [cx - r * 0.8, cy],
        [cx, cy - r],
      ];
  }
}

async function scarabocchio(host: HTMLElement, opts: OpzioniGiocattolo): Promise<GiocattoloVivo> {
  const mod: any = await import('roughjs');
  const rough = mod.default ?? mod;
  const tinte = palette(opts.tinta);
  const w = Math.max(180, host.clientWidth || 300);
  const h = Math.max(80, host.clientHeight || 120);
  const nebbia = el('div', 'g-palco');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  nebbia.append(svg);
  host.replaceChildren(nebbia);
  const forme: Forma[] = ['stella', 'razzo', 'pizza', 'gatto', 'pallone'];
  let indice = 0;
  let vivo = true;
  const svgRough = rough.svg(svg as unknown as SVGSVGElement);

  const disegna = (): void => {
    if (!vivo) return;
    const forma = forme[indice % forme.length];
    const punti = puntiForma(forma, w, h);
    const path = svgRough.polygon(punti, {
      stroke: tinte.coal,
      strokeWidth: 3,
      roughness: 1.6,
      fill: indice % 2 === 0 ? tinte.tinta : tinte.carta,
      fillStyle: 'hachure',
      hachureGap: 7,
      hachureAngle: -41,
      fillWeight: 2,
    }) as SVGElement;
    path.classList.add('g-tratti');
    svg.replaceChildren(path);
    const lunghezza = (path as SVGGeometryElement).getTotalLength?.() ?? 900;
    path.style.setProperty('--lunghezza', String(Math.ceil(lunghezza)));
    if (opts.ridotto) {
      path.style.strokeDasharray = 'none';
    } else {
      path.classList.add('g-tratti-anima');
    }
    indice += 1;
  };

  disegna();
  return {
    tocco: () => {
      svg.replaceChildren();
      vibra(10);
      if (opts.ridotto) disegna();
      else setTimeout(disegna, 220);
    },
    distruggi: () => {
      vivo = false;
      host.replaceChildren();
    },
  };
}

/* ------------------------------------------------------------------- Aereo */

function aereoSvg(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 60 40');
  svg.setAttribute('class', 'g-aereo-svg');
  const body = document.createElementNS(NS, 'path');
  body.setAttribute('d', 'M2 22 L56 8 L34 32 L26 24 Z');
  body.setAttribute('class', 'g-aereo-body');
  const fold = document.createElementNS(NS, 'path');
  fold.setAttribute('d', 'M2 22 L34 32 L26 24');
  fold.setAttribute('class', 'g-aereo-fold');
  svg.append(body, fold);
  return svg;
}

async function aereo(host: HTMLElement, opts: OpzioniGiocattolo): Promise<GiocattoloVivo> {
  const scena = el('div', 'g-aereo');
  const aereoEl = aereoSvg();
  scena.append(aereoEl, el('span', 'g-aereo-scritta', 'SI VOLA'));
  host.replaceChildren(scena);
  let anim: { cancel?: () => void; stop?: () => void } | null = null;
  let vivo = true;

  if (!opts.ridotto) {
    try {
      const mod: any = await import('motion/mini');
      const animate = mod.animate ?? mod.default?.animate;
      if (vivo && typeof animate === 'function') {
        anim = animate(
          aereoEl,
          {
            x: [-70, 20, 90, 20, -70],
            y: [50, 6, 42, 74, 50],
            rotate: [-14, 6, 18, 4, -14],
          },
          { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
        );
      }
    } catch {
      /* CSS di riserva: il disegno resta, il volo no */
    }
  }

  return {
    tocco: () => {
      // Un altro aereo parte dallo stesso punto, piegato e lanciato.
      const clone = aereoSvg();
      clone.classList.add('g-aereo-clone');
      scena.append(clone);
      setTimeout(() => clone.remove(), 950);
      vibra(12);
    },
    distruggi: () => {
      vivo = false;
      anim?.stop?.();
      anim?.cancel?.();
      host.replaceChildren();
    },
  };
}

/* ------------------------------------------------------- Fisica: matter-js */

type Tela = NonNullable<ReturnType<typeof creaTela>>;

interface Mondo {
  host: HTMLElement;
  tela: Tela;
  motore: any;
  corpo: any;
  mondo: any;
  matter: any;
  fermi(): void;
}

async function creaMondo(host: HTMLElement): Promise<Mondo | null> {
  const tela = creaTela(host);
  if (!tela) return null;
  const mod: any = await import('matter-js');
  const Matter = mod.default ?? mod;
  const motore = Matter.Engine.create({ gravity: { x: 0, y: 1.1 } });
  return {
    host,
    tela,
    motore,
    corpo: Matter.Bodies,
    mondo: Matter.Composite,
    matter: Matter,
    fermi() {
      Matter.Engine.clear(motore);
    },
  };
}

async function plinko(host: HTMLElement, opts: OpzioniGiocattolo): Promise<GiocattoloVivo> {
  const mondo = await creaMondo(host);
  if (!mondo) return { tocco: () => undefined, distruggi: () => host.replaceChildren() };
  const { tela, motore, corpo, mondo: composite, matter: Matter } = mondo;
  const { ctx, w, h } = tela;
  const c = palette(opts.tinta);

  const chiodi = [
    [0.25, 0.3], [0.5, 0.22], [0.75, 0.3],
    [0.16, 0.52], [0.38, 0.5], [0.62, 0.5], [0.84, 0.52],
  ];
  const statici: any[] = chiodi.map(([px, py]) =>
    corpo.circle(w * px, h * py, 3.5, {
      isStatic: true,
      render: { tipo: 'chiodo' },
    }),
  );
  for (let i = 1; i < 5; i++) {
    statici.push(
      corpo.rectangle((w * i) / 5, h - 18, 4, 34, { isStatic: true, render: { tipo: 'setto' } }),
    );
  }
  statici.push(corpo.rectangle(w / 2, h + 6, w, 12, { isStatic: true }));
  composite.add(motore.world, statici);

  const dischi: any[] = [];
  const parole = ['BOH', 'TRE', 'OTTO', 'MECHE', 'BOH'];
  let attesa = 0;
  let vivo = true;

  const lancia = (): void => {
    if (dischi.length >= 7) return;
    const disco = corpo.circle(w * (0.35 + Math.random() * 0.3), -10, 6, {
      restitution: 0.42,
      friction: 0.002,
      label: 'disco',
      render: { tinta: [c.tinta, c.carta, c.coal][dischi.length % 3] },
    });
    dischi.push(disco);
    composite.add(motore.world, disco);
  };

  const disegna = (): void => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = c.carta;
    ctx.fillRect(0, 0, w, h);
    for (const b of statici) {
      if (b.render.tipo === 'setto') disegnaTimbro(ctx, b.position.x - 2, b.position.y - 17, 4, 34, c.coal, c.coal);
      else {
        disegnaCerchio(ctx, b.position.x, b.position.y, b.circleRadius, c.coal, c.coal);
      }
    }
    for (const b of dischi) {
      disegnaCerchio(ctx, b.position.x, b.position.y, b.circleRadius, b.render.tinta, c.coal);
    }
    ctx.fillStyle = c.coal;
    ctx.font = '700 8px "Space Mono", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      ctx.fillText(parole[i], (w * (i + 0.5)) / 5, h - 2);
    }
  };

  const stop = orologio((dt) => {
    attesa += dt;
    if (attesa > 760) {
      attesa = 0;
      lancia();
    }
    Matter.Engine.update(motore, Math.min(dt, 33.34));
    for (let i = dischi.length - 1; i >= 0; i--) {
      if (dischi[i].position.y > h + 20) {
        composite.remove(motore.world, dischi[i]);
        dischi.splice(i, 1);
      }
    }
    disegna();
  });

  if (opts.ridotto) {
    stop.stop();
    lancia();
    Matter.Engine.update(motore, 16.6 * 18);
    disegna();
  }

  return {
    tocco: () => {
      lancia();
      vibra(10);
    },
    distruggi: () => {
      vivo = false;
      stop.stop();
      mondo.fermi();
      host.replaceChildren();
      void vivo;
    },
  };
}

async function barattolo(host: HTMLElement, opts: OpzioniGiocattolo): Promise<GiocattoloVivo> {
  const mondo = await creaMondo(host);
  if (!mondo) return { tocco: () => undefined, distruggi: () => host.replaceChildren() };
  const { tela, motore, corpo, mondo: composite, matter: Matter } = mondo;
  const { ctx, w, h } = tela;
  const c = palette(opts.tinta);

  const muro = 10;
  const pareti = [
    corpo.rectangle(w / 2, h - muro / 2, w, muro, { isStatic: true }),
    corpo.rectangle(muro / 2, h / 2, muro, h, { isStatic: true }),
    corpo.rectangle(w - muro / 2, h / 2, muro, h, { isStatic: true }),
  ];
  composite.add(motore.world, pareti);

  const biglie: any[] = [];
  const tinte = [c.tinta, c.coal, c.carta];
  let attesa = 0;

  const aggiungi = (): void => {
    if (biglie.length >= 13) {
      vuota();
      return;
    }
    const biglia = corpo.circle(w * (0.3 + Math.random() * 0.4), h * 0.1, 8, {
      restitution: 0.35,
      friction: 0.004,
      render: { tinta: tinte[biglie.length % tinte.length] },
    });
    biglie.push(biglia);
    composite.add(motore.world, biglia);
  };

  const premia = (): void => {
    if (opts.ridotto) return;
    void import('canvas-confetti').then((mod: any) => {
      const confetti = mod.default ?? mod;
      confetti({
        particleCount: 40,
        spread: 55,
        startVelocity: 26,
        gravity: 1.4,
        ticks: 55,
        scalar: 0.9,
        shapes: ['square'],
        colors: [c.tinta, c.coal, c.carta, colore('--mustard')],
        disableForReducedMotion: true,
      });
    });
  };

  const vuota = (): void => {
    for (const b of biglie) composite.remove(motore.world, b);
    biglie.length = 0;
    premia();
  };

  const disegna = (): void => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = c.carta;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = c.coal;
    ctx.strokeRect(muro, 6, w - muro * 2, h - muro - 6);
    for (const b of biglie) disegnaCerchio(ctx, b.position.x, b.position.y, 8, b.render.tinta, c.coal);
    ctx.fillStyle = c.coal;
    ctx.font = '700 9px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${biglie.length}/13`, muro + 6, 20);
  };

  const stop = orologio((dt) => {
    attesa += dt;
    if (attesa > 380 && biglie.length < 13) {
      attesa = 0;
      aggiungi();
    }
    Matter.Engine.update(motore, Math.min(dt, 33.34));
    disegna();
  });

  if (opts.ridotto) {
    stop.stop();
    for (let i = 0; i < 6; i++) aggiungi();
    Matter.Engine.update(motore, 16.6 * 40);
    disegna();
  } else {
    // Il barattolo non parte vuoto: tre biglie danno subito il senso di pieno.
    for (let i = 0; i < 3; i++) aggiungi();
  }

  return {
    tocco: () => {
      if (biglie.length >= 13) vuota();
      else aggiungi();
      vibra(10);
    },
    distruggi: () => {
      stop.stop();
      mondo.fermi();
      host.replaceChildren();
    },
  };
}

async function domino(host: HTMLElement, opts: OpzioniGiocattolo): Promise<GiocattoloVivo> {
  const tela = creaTela(host);
  if (!tela) return { tocco: () => undefined, distruggi: () => host.replaceChildren() };
  const { ctx, w, h } = tela;
  const c = palette(opts.tinta);
  const n = Math.min(10, Math.max(6, Math.floor(w / 34)));
  const passo = (w - 40) / n;
  // Catena cinematica: le tessere sono sottili e Matter le espelle dal pavimento.
  // Qui l'angolo cresce a mano, con la stessa caduta a catena e nessun rimbalzo.
  const tessere = Array.from({ length: n }, (_, i) => ({
    x: 20 + i * passo,
    angolo: 0,
    caduta: false,
    tinta: i % 2 ? c.tinta : c.carta,
  }));
  let vivo = true;

  const spingi = (): void => {
    if (!tessere[0]) return;
    tessere[0].caduta = true;
    vibra(12);
  };
  const partenza = setTimeout(spingi, 650);

  const disegna = (): void => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = c.carta;
    ctx.fillRect(0, 0, w, h);
    for (const t of tessere) {
      ctx.save();
      ctx.translate(t.x, h - 4);
      ctx.rotate(t.angolo);
      disegnaTimbro(ctx, -3.5, -46, 7, 46, t.tinta, c.coal);
      ctx.fillStyle = c.coal;
      ctx.beginPath();
      ctx.arc(0, -23, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const stop = orologio(() => {
    for (let i = 0; i < tessere.length; i++) {
      const t = tessere[i];
      if (!t.caduta) continue;
      if (t.angolo < 1.32) t.angolo = Math.min(1.32, t.angolo + 0.055);
      if (t.angolo > 0.5 && tessere[i + 1]) tessere[i + 1].caduta = true;
    }
    disegna();
  });

  if (opts.ridotto) {
    stop.stop();
    disegna();
  }

  return {
    tocco: spingi,
    distruggi: () => {
      vivo = false;
      clearTimeout(partenza);
      stop.stop();
      host.replaceChildren();
      void vivo;
    },
  };
}

/* ------------------------------------------------------------- Fabrica */

export async function creaGiocattolo(
  id: GiocattoloId,
  host: HTMLElement,
  opts: OpzioniGiocattolo,
): Promise<GiocattoloVivo> {
  preparaPalco(host);
  switch (id) {
    case 'timbro':
      return timbro(host, opts);
    case 'tabellone':
      return tabellone(host);
    case 'culla':
      return culla(host);
    case 'macchina':
      return macchina(host, opts);
    case 'dadi':
      return dadi(host, opts);
    case 'scarabocchio':
      return scarabocchio(host, opts);
    case 'aereo':
      return aereo(host, opts);
    case 'plinko':
      return plinko(host, opts);
    case 'barattolo':
      return barattolo(host, opts);
    case 'domino':
      return domino(host, opts);
  }
}
