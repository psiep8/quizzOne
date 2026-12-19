import { anomaliesToCsv, buildCommandsText, missingToCsv, reasonLabel } from './media-admin-export';
import type { MediaCheckResult } from '../../../core/services/media-admin.service';

describe('media-admin-export', () => {
  it('traduce i motivi del controllo', () => {
    expect(reasonLabel('assente')).toBe('File assente');
    expect(reasonLabel('vuoto')).toBe('File vuoto');
    expect(reasonLabel('illeggibile')).toBe('Illeggibile');
    expect(reasonLabel('durata_anomala')).toBe('Durata anomala');
    expect(reasonLabel('formato_errato')).toBe('Formato errato');
    expect(reasonLabel('non_raggiungibile')).toBe('Non raggiungibile via HTTP');
    expect(reasonLabel('silenzio')).toBe('Audio muto (silenzio)');
  });

  it('esporta il CSV delle anomalie di categoria', () => {
    const csv = anomaliesToCsv([{
      id: 'anomalia:0', category: 'musica', game: 'MUSICA', title: 'Titolo',
      file: 'questions/music-themes.json', detail: 'era incoerente; controlla "year"',
    }]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('id;categoria;gioco;titolo;file;dettaglio');
    expect(lines[1]).toContain('era incoerente; controlla ""year""');
  });

  it('esporta il CSV con intestazione e celle protette', () => {
    const csv = missingToCsv([
      {
        id: 'music:0', category: 'musica', game: 'MUSICA', title: 'Titolo "speciale"; con punto e virgola',
        file: '/media/music/a.m4a', status: 'missing', reason: 'assente',
      },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('id;categoria;gioco;titolo;file;motivo');
    expect(lines[1]).toContain('"Titolo ""speciale""; con punto e virgola"');
    expect(lines[1]).toContain('File assente');
  });

  it('prepara la lista da incollare con comandi e file', () => {
    const result: MediaCheckResult = {
      status: 'DONE', checkedAt: 1, deep: false, total: 1, present: 0, missingCount: 1, light: 'rosso',
      ready: false, categories: [], verdictIssues: [],
      missing: [{
        id: 'music:0:audio', category: 'musica', game: 'MUSICA', title: 'Titolo',
        file: '/media/music/a.m4a', status: 'missing', reason: 'assente',
      }],
      orphans: ['/media/music/orfano.m4a'],
      commands: [{ id: 'scarica-musica', command: 'npm run scarica:musica' }],
      metrics: {},
    };
    const text = buildCommandsText(result);
    expect(text).toContain('npm run scarica:musica');
    expect(text).toContain('/media/music/a.m4a');
    expect(text).toContain('/media/music/orfano.m4a');
  });
});
