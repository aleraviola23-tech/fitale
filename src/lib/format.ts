export const fmtClock = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const h = Math.floor(m / 60);
  return h > 0
    ? `${h}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Italian number formatting without relying on Intl (Hermes on Android may lack locales). */
export const fmtNum = (n: number) => {
  const neg = n < 0;
  const abs = Math.abs(n);
  const int = Math.trunc(abs);
  const dec = Math.round((abs - int) * 10);
  const intStr = String(dec === 10 ? int + 1 : int).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const out = dec && dec !== 10 ? `${intStr},${dec}` : intStr;
  return neg ? `-${out}` : out;
};

const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export const dayName = (d: Date) => DAYS[d.getDay()];
export const dayLetter = (d: Date) => DAYS[d.getDay()][0];
export const fmtLongDate = (d: Date) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const fmtShortDate = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};

/** Rest time as minutes:seconds, e.g. 150 → "2:30", 45 → "0:45". */
export const fmtRest = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
