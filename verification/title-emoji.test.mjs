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

test('ball titles keep their specific icon even when OpenAI suggests confetti',()=>{
 for(const name of [null,'ball','confetti ball','wrapped gift']){
  assert.equal(listingTitleIcon('Ball',name),'⚽');
  assert.equal(listingTitleIcon('Confetti Ball',name),'🎊');
  assert.equal(listingTitleIcon('Tennis Ball',name),'🎾');
 }
 assert.equal(listingTitleIcon('Ball for playing',null),'⚽');
 assert.equal(listingTitleIcon('Ball for playing','confetti ball'),'⚽');
 assert.equal(listingTitleIcon('🎊 Ball',null),'⚽');
 assert.equal(listingTitleIcon('Zqxv 123','confetti ball'),'🎁');
});
