/**
 * Editors read schema help and validation messages; decision records and markup terms
 * belong in code comments (AB#427). Guarded by the schema and translation tests.
 */
export const INTERNAL_REFERENCE = /ADR-\d|AB#\d|§|\bdecision \d|\bh[1-6]\b|\bsubtag\b|kielialatunniste/i;
