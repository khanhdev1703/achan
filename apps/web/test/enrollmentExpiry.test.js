import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getExpectedEnrollmentExpiry } from '../src/features/enrollments/enrollmentExpiry.js';

test('expiry clamps the last day of January in leap and non-leap years', () => {
    assert.equal(getExpectedEnrollmentExpiry(new Date('2028-01-31T08:00:00Z'), 1).toISOString(), '2028-02-29T08:00:00.000Z');
    assert.equal(getExpectedEnrollmentExpiry(new Date('2027-01-31T08:00:00Z'), 1).toISOString(), '2027-02-28T08:00:00.000Z');
});

test('expiry advances months using the current date in Vietnam', () => {
    assert.equal(getExpectedEnrollmentExpiry(new Date('2027-01-30T19:00:00Z'), 1).toISOString(), '2027-02-27T19:00:00.000Z');
    assert.equal(getExpectedEnrollmentExpiry(new Date('2026-11-11T18:19:00Z'), 3).toISOString(), '2027-02-11T18:19:00.000Z');
});

test('expiry rejects fractional, zero and excessive durations', () => {
    const now = new Date('2026-12-11T09:00:00Z');
    for (const months of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER, 100000]) {
        assert.equal(getExpectedEnrollmentExpiry(now, months), null);
    }
});
