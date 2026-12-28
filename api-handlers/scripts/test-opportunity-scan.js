'use strict';
const assert=require('assert');
const {eventMarket,median}=require('../api-handlers/opportunity-scan');
assert.strictEqual(median([0.6,0.5,0.55]),0.55);
const event={home_team:'Duke Blue Devils',away_team:'North Carolina Tar Heels',bookmakers:[
 {key:'book_a',last_update:'2026-12-26T18:00:00Z',markets:[{key:'h2h',outcomes:[{name:'Duke Blue Devils',price:-150},{name:'North Carolina Tar Heels',price:130}]}]},
 {key:'book_b',last_update:'2026-12-26T18:01:00Z',markets:[{key:'h2h',outcomes:[{name:'Duke Blue Devils',price:-140},{name:'North Carolina Tar Heels',price:120}]}]}
]};
const m=eventMarket(event);
assert.ok(m.probability>0.5&&m.probability<1,'two-way no-vig probability should be valid');
assert.strictEqual(m.bookmakerCount,2);
assert.strictEqual(m.latest,'2026-12-26T18:01:00Z');
console.log('opportunity scanner tests passed: bookmaker matching, no-vig aggregation and timestamps');
