import test from 'node:test';
import assert from 'node:assert/strict';
import {checkProration} from './check.mjs';
const base = {currency:'CAD',start:'2026-12-01',end:'2026-12-31',billedMinor:'1500',
  changes:[{at:'2026-12-01',periodPriceMinor:'1000'},{at:'2026-12-16',periodPriceMinor:'2000'}]};
test('weights price changes by days',()=>{const r=checkProration(base);assert.equal(r.expectedMinor,'1500');assert.equal(r.matches,true);assert.equal(r.segments[0].days,15)});
test('rounds half up only once',()=>{const r=checkProration({...base,end:'2026-12-03',billedMinor:'1',changes:[{at:'2026-12-01',periodPriceMinor:'0'},{at:'2026-12-02',periodPriceMinor:'1'}]});assert.equal(r.expectedMinor,'1')});
test('reports signed discrepancy',()=>assert.equal(checkProration({...base,billedMinor:'1499'}).differenceMinor,'-1'));
test('sorts input without changing it',()=>{const changes=[...base.changes].reverse();assert.equal(checkProration({...base,changes}).expectedMinor,'1500');assert.equal(changes[0].at,'2026-12-16')});
test('rejects impossible dates, duplicate changes and invalid money',()=>{
 assert.throws(()=>checkProration({...base,start:'2026-02-30'}));
 assert.throws(()=>checkProration({...base,changes:[base.changes[0],base.changes[0]]}));
 assert.throws(()=>checkProration({...base,billedMinor:'1.5'}));
 assert.throws(()=>checkProration({...base,end:base.start}));
});
test('rejects changes outside the period',()=>assert.throws(()=>checkProration({...base,changes:[base.changes[0],{at:base.end,periodPriceMinor:'1'}]})));
