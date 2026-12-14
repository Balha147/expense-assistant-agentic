const TIME_ZONE = 'Europe/Paris';

/** Date du jour au format YYYY-MM-DD, fuseau Europe/Paris. */
export function getToday(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}

/** Mois courant au format YYYY-MM. */
export function getCurrentMonth(now = new Date()): string {
    return getToday(now).slice(0, 7);
}

/** Mois précédent d'un mois "YYYY-MM". */
export function getPreviousMonthOf(month: string): string {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Mois précédent le mois courant. */
export function getPreviousMonth(now = new Date()): string {
    return getPreviousMonthOf(getCurrentMonth(now));
}