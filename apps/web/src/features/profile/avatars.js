// Keep source URLs for provenance and compatibility with previously saved profiles.
// Unsplash+ sources use https://unsplash.com/plus/license.

const AVATAR_SOURCES = [
    { id: 'elephant', url: 'https://plus.unsplash.com/premium_vector-1731055890313-d11fc2c285a7?w=400&h=400&fit=crop', name: 'Voi con' },
    { id: 'fox', url: 'https://plus.unsplash.com/premium_vector-1724454165515-3ada55ad86d3?w=400&h=400&fit=crop', name: 'Cáo nhỏ' },
    { id: 'panda', url: 'https://images.unsplash.com/vector-1757199990469-b6e3c43099e7?w=400&h=400&fit=crop', name: 'Gấu Trúc' },
    { id: 'lion', url: 'https://plus.unsplash.com/premium_vector-1721522907305-853aff577dfd?w=400&h=400&fit=crop', name: 'Sư Tử' },
    { id: 'ladybug', url: 'https://plus.unsplash.com/premium_vector-1731715491660-6ff1e08febc0?w=400&h=400&fit=crop', name: 'Cánh cam' },
    { id: 'koala', url: 'https://images.unsplash.com/vector-1749806257162-e13c295ab4c0?w=400&h=400&fit=crop', name: 'Koala' },
    { id: 'rabbit', url: 'https://plus.unsplash.com/premium_vector-1720019739376-49d02409dae1?w=400&h=400&fit=crop', name: 'Thỏ trắng' },
    { id: 'cat', url: 'https://images.unsplash.com/vector-1741847236185-27b1ff478511?w=400&h=400&fit=crop', name: 'Mèo lười' },
    { id: 'dog', url: 'https://plus.unsplash.com/premium_vector-1730866160496-abb4e8e12919?w=400&h=400&fit=crop', name: 'Cún con' },
    { id: 'penguin', url: 'https://images.unsplash.com/photo-1598439210625-5067c578f3f6?w=400&h=400&fit=crop', name: 'Cánh cụt' },
    { id: 'owl', url: 'https://plus.unsplash.com/premium_vector-1738589662169-d25c3ea03382?w=400&h=400&fit=crop', name: 'Cú đêm' },
    { id: 'deer', url: 'https://plus.unsplash.com/premium_vector-1724419775589-a443c2004f9d?w=400&h=400&fit=crop', name: 'Hươu sao' },
    { id: 'bee', url: 'https://plus.unsplash.com/premium_vector-1732213787591-641ea4defbb4?w=400&h=400&fit=crop', name: 'Ong' },
    { id: 'bear', url: 'https://plus.unsplash.com/premium_vector-1755045448266-aa25a053c366?w=400&h=400&fit=crop', name: 'Gấu nâu' },
    { id: 'hedgehog', url: 'https://plus.unsplash.com/premium_vector-1746724605519-ef89b8de4c34?w=400&h=400&fit=crop', name: 'Con nhím' },
    { id: 'squirrel', url: 'https://images.unsplash.com/vector-1756774242551-af5634a561ad?w=400&h=400&fit=crop', name: 'Sóc nhỏ' },
    { id: 'jellyfish', url: 'https://plus.unsplash.com/premium_vector-1724834248296-1e2eedfcfa86?w=400&h=400&fit=crop', name: 'Sứa biển' },
    { id: 'giraffe', url: 'https://images.unsplash.com/vector-1740286698448-13e9b06e53d8?w=400&h=400&fit=crop', name: 'Hươu cao cổ' },
    { id: 'whale', url: 'https://images.unsplash.com/vector-1740629145770-fdbf92aaed9a?w=400&h=400&fit=crop', name: 'Cá voi' },
    { id: 'horse', url: 'https://plus.unsplash.com/premium_vector-1721839366958-c083c6d217db?w=400&h=400&fit=crop', name: 'Ngựa' },
];

export const ANIMAL_AVATARS = AVATAR_SOURCES.map(({ id, name }) => ({
    id,
    name,
    url: `/images/avatars/${id}.webp`,
}));

export const DEFAULT_AVATAR_URL = ANIMAL_AVATARS[0].url;

const localAvatarBySource = new Map(
    AVATAR_SOURCES.map((avatar, index) => {
        const source = new URL(avatar.url);
        return [source.origin + source.pathname, ANIMAL_AVATARS[index].url];
    })
);

// Resolve old Unsplash selections locally without changing custom/uploaded avatars.
export const resolveAvatarUrl = (value) => {
    if (!value) return value;

    try {
        const source = new URL(value);
        return localAvatarBySource.get(source.origin + source.pathname) || value;
    } catch {
        return value;
    }
};
