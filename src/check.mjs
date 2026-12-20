const DAY = 86400000;
const currencies = new Set(['CAD', 'USD', 'EUR', 'GBP']);

function day(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(label + ' must be YYYY-MM-DD');
  const time = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error(label + ' is invalid');
  return time / DAY;
}

function cents(value, label) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,12})$/.test(value)) throw new Error(label + ' must be an integer minor-unit string');
  return BigInt(value);
}

export function checkProration(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected an object');
  const { currency, start, end, changes, billedMinor } = input;
  if (!currencies.has(currency)) throw new Error('Unsupported currency');
  const first = day(start, 'start'), last = day(end, 'end');
  if (last <= first || last - first > 366) throw new Error('Period must be 1–366 days');
  if (!Array.isArray(changes) || !changes.length || changes.length > 100) throw new Error('Provide 1–100 price changes');
  const rates = changes.map((change, index) => {
    if (!change || typeof change !== 'object') throw new Error('Invalid change');
    return { at: day(change.at, 'change date'), rate: cents(change.periodPriceMinor, 'periodPriceMinor'), index };
  }).sort((a, b) => a.at - b.at);
  if (rates[0].at !== first) throw new Error('First price must start on period start');
  let numerator = 0n;
  const segments = rates.map((rate, i) => {
    const stop = rates[i + 1]?.at ?? last;
    if (rate.at < first || rate.at >= last || stop <= rate.at || stop > last) throw new Error('Change dates must be unique and inside the period');
    const days = stop - rate.at;
    numerator += BigInt(days) * rate.rate;
    return { start: new Date(rate.at * DAY).toISOString().slice(0, 10), days, periodPriceMinor: String(rate.rate) };
  });
  const denominator = BigInt(last - first);
  const expected = (numerator * 2n + denominator) / (2n * denominator);
  const billed = cents(billedMinor, 'billedMinor');
  return { currency, days: last - first, rounding: 'half-up on total', segments,
    expectedMinor: String(expected), billedMinor: String(billed), differenceMinor: String(billed - expected),
    matches: billed === expected };
}
