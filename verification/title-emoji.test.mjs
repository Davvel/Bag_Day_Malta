import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listingTitleIcon} from '../reuse/item-dictionary.mjs';

test('English emoji names map across listing languages',()=>{
 for(const title of ['Green Book','Ktieb aħdar','Libro verde']){
  assert.equal(listingTitleIcon(title,'green book'),'📗');
  assert.equal(listingTitleIcon(title,'book'),'📚');
  assert.equal(listingTitleIcon(title,null),'📚');
 }
});

test('an unknown emoji name falls back locally, then to the wrapped gift',()=>{
 assert.equal(listingTitleIcon('Libro verde','unknown emoji'),'📚');
 assert.equal(listingTitleIcon('Zqxv 123',null),'🎁');
 assert.equal(listingTitleIcon('Green Book','wrapped gift'),'🎁');
});
