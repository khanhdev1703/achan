import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMAL_AVATARS, resolveAvatarUrl } from '../src/features/profile/avatars.js';

test('previously saved Unsplash selections resolve to local avatars', () => {
    assert.equal(
        resolveAvatarUrl('https://plus.unsplash.com/premium_vector-1731055890313-d11fc2c285a7?w=400&h=400&fit=crop'),
        ANIMAL_AVATARS[0].url
    );
    assert.equal(
        resolveAvatarUrl('https://images.unsplash.com/photo-1598439210625-5067c578f3f6?w=96'),
        '/images/avatars/penguin.webp'
    );
});

test('custom uploads, local selections and empty avatars remain unchanged', () => {
    for (const avatar of [
        '/uploads/avatar.png',
        '/images/avatars/fox.webp',
        'https://example.com/avatar.png',
        'https://example.com/photo-1598439210625-5067c578f3f6',
        'https://images.unsplash.com/photo-another-image',
        '',
        null,
        undefined,
    ]) {
        assert.equal(resolveAvatarUrl(avatar), avatar);
    }
});
