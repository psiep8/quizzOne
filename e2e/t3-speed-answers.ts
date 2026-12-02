/**
 * Risposte delle microprove Speed Rush.
 *
 * Sono la copia delle mappe di `SpeedRushService`: il server non espone la
 * soluzione, quindi il test la ricava dalla prova pubblica. Se cambia una voce
 * nella banca, va aggiornata anche qui.
 */

export const SPEED_FLAGS: Record<string, string> = {
  '🇨🇲': 'CAMERUN', '🇸🇳': 'SENEGAL', '🇮🇹': 'ITALIA', '🇫🇷': 'FRANCIA',
  '🇩🇪': 'GERMANIA', '🇪🇸': 'SPAGNA', '🇵🇹': 'PORTOGALLO', '🇧🇷': 'BRASILE',
  '🇦🇷': 'ARGENTINA', '🇯🇵': 'GIAPPONE', '🇨🇦': 'CANADA', '🇲🇽': 'MESSICO',
  '🇳🇬': 'NIGERIA', '🇬🇭': 'GHANA', '🇧🇪': 'BELGIO', '🇳🇱': 'OLANDA',
  '🇸🇪': 'SVEZIA', '🇳🇴': 'NORVEGIA', '🇩🇰': 'DANIMARCA', '🇬🇷': 'GRECIA',
  '🇹🇷': 'TURCHIA', '🇪🇬': 'EGITTO', '🇲🇦': 'MAROCCO', '🇿🇦': 'SUDAFRICA',
  '🇦🇺': 'AUSTRALIA', '🇮🇳': 'INDIA', '🇨🇳': 'CINA', '🇰🇷': 'COREA DEL SUD',
  '🇨🇭': 'SVIZZERA', '🇦🇹': 'AUSTRIA', '🇵🇱': 'POLONIA', '🇺🇦': 'UCRAINA',
  '🇮🇪': 'IRLANDA', '🇺🇾': 'URUGUAY', '🇨🇱': 'CILE', '🇨🇴': 'COLOMBIA',
  '🇵🇪': 'PERÙ', '🇰🇪': 'KENIA', '🇪🇹': 'ETIOPIA', '🇹🇳': 'TUNISIA',
  '🇩🇿': 'ALGERIA', '🇮🇸': 'ISLANDA', '🇫🇮': 'FINLANDIA',
};

export const SPEED_PROVERBS: Record<string, string> = {
  "L'unione fa la...": 'FORZA',
  'Chi va piano va sano e va...': 'LONTANO',
  'Meglio un uovo oggi che una gallina...': 'DOMANI',
  'Chi dorme non piglia...': 'PESCI',
  'A caval donato non si guarda in...': 'BOCCA',
  "Tra il dire e il fare c'è di mezzo il...": 'MARE',
  "L'appetito vien...": 'MANGIANDO',
  'La notte porta...': 'CONSIGLIO',
  'Roma non è stata costruita in un...': 'GIORNO',
  'Chi trova un amico trova un...': 'TESORO',
  'Non è tutto oro quello che...': 'LUCCICA',
  'Tanto va la gatta al lardo che ci lascia lo...': 'ZAMPINO',
  'Il buongiorno si vede dal...': 'MATTINO',
  'Una rondine non fa...': 'PRIMAVERA',
  'Chi semina vento raccoglie...': 'TEMPESTA',
  'Acqua cheta...': 'ROVINA I PONTI',
  'Chi non risica non...': 'ROSICA',
  'Le bugie hanno le gambe...': 'CORTE',
  "Quando il gatto non c'è i topi...": 'BALLANO',
  'Ogni cosa a suo...': 'TEMPO',
};

export const SPEED_CITIES: Record<string, string> = {
  Roma: 'LAZIO', Milano: 'LOMBARDIA', Napoli: 'CAMPANIA', Torino: 'PIEMONTE',
  Firenze: 'TOSCANA', Venezia: 'VENETO', Bologna: 'EMILIA-ROMAGNA',
  Palermo: 'SICILIA', Genova: 'LIGURIA', Bari: 'PUGLIA',
  Verona: 'VENETO', Pisa: 'TOSCANA', Perugia: 'UMBRIA', Cagliari: 'SARDEGNA',
  Trieste: 'FRIULI-VENEZIA GIULIA', Trento: 'TRENTINO-ALTO ADIGE',
  Ancona: 'MARCHE', Pescara: 'ABRUZZO', 'Reggio Calabria': 'CALABRIA',
  Potenza: 'BASILICATA', Campobasso: 'MOLISE', Aosta: "VALLE D'AOSTA",
  Udine: 'FRIULI-VENEZIA GIULIA', Matera: 'BASILICATA', Treviso: 'VENETO',
  Bergamo: 'LOMBARDIA', Salerno: 'CAMPANIA', Lecce: 'PUGLIA', Sassari: 'SARDEGNA',
  Parma: 'EMILIA-ROMAGNA', Livorno: 'TOSCANA', 'La Spezia': 'LIGURIA',
  Novara: 'PIEMONTE', Catanzaro: 'CALABRIA', 'Ascoli Piceno': 'MARCHE',
  "L'Aquila": 'ABRUZZO', Foligno: 'UMBRIA', Ragusa: 'SICILIA',
  Oristano: 'SARDEGNA', Rovigo: 'VENETO', Biella: 'PIEMONTE', Sondrio: 'LOMBARDIA',
};

export const SPEED_WORDS: Record<string, [string, string]> = {
  BELLO: ['CARINO', 'BRUTTO'], VELOCE: ['RAPIDO', 'LENTO'],
  GRANDE: ['ENORME', 'PICCOLO'], FACILE: ['SEMPLICE', 'DIFFICILE'],
  CALDO: ['BOLLENTE', 'FREDDO'], INIZIARE: ['COMINCIARE', 'FINIRE'],
  PULITO: ['LINDO', 'SPORCO'], CORAGGIOSO: ['AUDACE', 'CODARDO'],
  RICCO: ['BENESTANTE', 'POVERO'], ANTICO: ['VECCHIO', 'MODERNO'],
  FELICE: ['CONTENTO', 'TRISTE'], BUIO: ['SCURO', 'LUMINOSO'],
  FORTE: ['ROBUSTO', 'DEBOLE'],
};

export const SPEED_ENGLISH: Record<string, string> = {
  DOG: 'CANE', CAT: 'GATTO', HORSE: 'CAVALLO', FISH: 'PESCE',
  HOUSE: 'CASA', SCHOOL: 'SCUOLA', CITY: 'CITTÀ', STREET: 'STRADA',
  BOOK: 'LIBRO', BREAD: 'PANE', WATER: 'ACQUA', SUN: 'SOLE', MOON: 'LUNA',
  SEA: 'MARE', MOUNTAIN: 'MONTAGNA', FLOWER: 'FIORE', FIRE: 'FUOCO',
  SNOW: 'NEVE', FRIEND: 'AMICO', NIGHT: 'NOTTE',
};

export const SPEED_MIXES: Record<string, string[]> = {
  VERDE: ['GIALLO', 'BLU'],
  ARANCIONE: ['ROSSO', 'GIALLO'],
  VIOLA: ['ROSSO', 'BLU'],
};
