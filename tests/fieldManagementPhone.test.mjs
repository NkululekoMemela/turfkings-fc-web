import test from 'node:test';import assert from 'node:assert/strict';
import {normaliseManagementPhone} from '../functions/fieldManagementPhone.mjs';
test('Field management accepts South African office and mobile numbers in a consistent international format',()=>{
 assert.equal(normaliseManagementPhone('021 123 4567'),'+27211234567');
 assert.equal(normaliseManagementPhone('+27 (82) 123-4567'),'+27821234567');
 assert.equal(normaliseManagementPhone('27821234567'),'+27821234567');
 for(const value of ['', 'telephone pending','02123','+000123456789','+27211234567 ext 4'])assert.equal(normaliseManagementPhone(value),'');
});
