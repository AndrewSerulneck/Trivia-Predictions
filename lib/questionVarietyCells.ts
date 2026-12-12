// Which table columns an area counts in. Shared by the Variety table (client) and the overview totals (server), so
// the two can't disagree.

/** Current Events areas hold one rolling era; every month column applies to them. */
export const appliesTo = (eras: string[], column: string): boolean => eras.includes(column) || /^\d{4}-\d{2}$/.test(column);
