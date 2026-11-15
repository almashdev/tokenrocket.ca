import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base58check, parseExtPub, receiveAddress } from './xpub.ts';

// BIP84 test vector (the public "abandon ... about" test mnemonic, account 0): its zpub and first receiving addresses.
const ZPUB = 'zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs';
test('a zpub gives the BIP84 receiving addresses', () => {
  assert.equal(receiveAddress(ZPUB, 0), 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
  assert.equal(receiveAddress(ZPUB, 1), 'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g');
});
test('legacy addresses are base58check with version 0', () => {
  assert.equal(base58check(new Uint8Array(21)), '1111111111111111111114oLvT2');
  assert.throws(() => parseExtPub('xpub' + ZPUB.slice(4)), 'a changed prefix fails the checksum');
});
test('a private key, a broken key or a hardened index is refused', () => {
  assert.throws(() => parseExtPub('xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi'));
  assert.throws(() => parseExtPub(ZPUB.slice(0, -1) + (ZPUB.endsWith('s') ? 't' : 's')));
  assert.throws(() => receiveAddress(ZPUB, 0x80000000));
  assert.throws(() => receiveAddress(ZPUB, -1));
});
