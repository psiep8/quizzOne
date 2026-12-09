import { Routes } from '@angular/router';
import { DesktopOnlyGuard } from './core/guards/desktop-only.guard';
import { MobileOnlyGuard } from './core/guards/mobile-only.guard';

/**
 * Route lazy: ogni schermata arriva nel suo chunk, quindi la TV non scarica
 * il pannello admin e il telefono non scarica i componenti della TV.
 */
const tv = () => import('./features/tv/game.component').then((module) => module.GameComponent);
const remote = () => import('./features/remote/remote.component').then((module) => module.RemoteComponent);
const admin = () => import('./features/admin/admin.component').then((module) => module.Admin);
const bonusPreview = () =>
  import('./features/bonus/preview/bonus-preview.component').then((module) => module.BonusPreview);
const audioLab = () => import('./features/audio/audio-lab.component').then((module) => module.AudioLab);
const credits = () => import('./features/credits/credits.component').then((module) => module.Credits);
const setteEMezzo = () =>
  import('./features/games/sette-e-mezzo/sette-e-mezzo-game.component')
    .then((module) => module.SetteEMezzoGameComponent);
const cacciaProva = () =>
  import('./features/caccia/prova/caccia-prova.component').then((module) => module.CacciaProvaComponent);
const cacciaTv = () =>
  import('./features/caccia/tv/caccia-tv.component').then((module) => module.CacciaTvComponent);
const cacciaPlay = () =>
  import('./features/caccia/play/caccia-play.component').then((module) => module.CacciaPlayComponent);
const selfie = () => import('./features/foto/selfie.component').then((module) => module.Selfie);
const selfieTv = () =>
  import('./features/foto/selfie-tv.component').then((module) => module.SelfieTv);
const poster = () => import('./features/foto/poster.component').then((module) => module.Poster);
const demo = () =>
  import('./features/tv/demo-page.component').then((module) => module.DemoPageComponent);
const home = () => import('./features/home/home.component').then((module) => module.HomeComponent);
const joinShort = () =>
  import('./features/remote/join-short.component').then((module) => module.JoinShortComponent);
const attesaDemo = () =>
  import('./features/remote/attesa/attesa-demo.component').then((module) => module.AttesaDemoComponent);

export const routes: Routes = [
  {
    path: '',
    loadComponent: home,
    pathMatch: 'full'
  },
  {
    path: 'p/:code',
    loadComponent: joinShort,
    canActivate: [MobileOnlyGuard]
  },
  {
    path: 'tv',
    loadComponent: tv,
    canActivate: [DesktopOnlyGuard]
  },
  {
    path: 'play',
    loadComponent: remote,
    canActivate: [MobileOnlyGuard]
  },
  {
    path: 'admin',
    loadComponent: admin
  },
  {
    path: 'audio',
    loadComponent: audioLab
  },
  {
    path: 'crediti',
    loadComponent: credits
  },
  {
    path: 'sette-e-mezzo',
    loadComponent: setteEMezzo
  },
  {
    path: 'caccia',
    loadComponent: cacciaTv,
    canActivate: [DesktopOnlyGuard]
  },
  {
    path: 'caccia/play',
    loadComponent: cacciaPlay,
    canActivate: [MobileOnlyGuard]
  },
  {
    path: 'caccia/prova',
    loadComponent: cacciaProva
  },
  {
    path: 'selfie',
    loadComponent: selfie,
    canActivate: [MobileOnlyGuard]
  },
  {
    path: 'selfie-tv',
    loadComponent: selfieTv,
    canActivate: [DesktopOnlyGuard]
  },
  {
    path: 'poster',
    loadComponent: poster,
    data: { mode: 'poster' }
  },
  {
    path: 'diplomi',
    loadComponent: poster,
    data: { mode: 'diplomi' }
  },
  {
    path: 'bonus-preview',
    loadComponent: bonusPreview
  },
  {
    path: 'bonus-preview/:type',
    loadComponent: bonusPreview
  },
  {
    path: 'demo/:key',
    loadComponent: demo
  },
  {
    // Banco di prova delle attese: fotografie e demo, fuori dal flusso di gioco.
    path: 'attesa-demo',
    loadComponent: attesaDemo
  },
];
