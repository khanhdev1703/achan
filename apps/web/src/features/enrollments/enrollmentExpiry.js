const vietnamOffset = 7 * 60 * 60 * 1000;

export function getExpectedEnrollmentExpiry(date, months) {
    if (!Number.isSafeInteger(months) || months < 1) return null;

    // Use the same Vietnam calendar and end-of-month rule as enrollment creation.
    const calendar = new Date(date.getTime() + vietnamOffset);
    const day = calendar.getUTCDate();
    calendar.setUTCDate(1);
    calendar.setUTCMonth(calendar.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
    calendar.setUTCDate(Math.min(day, lastDay));

    const expiresAt = new Date(calendar.getTime() - vietnamOffset);
    return Number.isFinite(expiresAt.getTime()) && expiresAt.getUTCFullYear() < 9999 ? expiresAt : null;
}
