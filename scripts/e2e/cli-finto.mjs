// CLI finto per la prova del verdetto: si comporta come Playwright ma senza
// suite. `--esce` decide il codice, `--riepilogo` cosa scrive nel log.
const args = process.argv.slice(2);
const esce = Number(args[args.indexOf('--esce') + 1] ?? 0);
const riepilogo = args[args.indexOf('--riepilogo') + 1] ?? '  1 passed';
console.log(riepilogo);
process.exit(esce);
