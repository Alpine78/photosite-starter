/**
 * Editors read schema help and validation messages; decision records, markup terms and
 * maintenance commands belong in code comments and maintainer docs (AB#427, AB#301).
 * Guarded by the schema and translation tests.
 */
export const INTERNAL_REFERENCE = /ADR-\d|AB#\d|§|\bdecision \d|\bh[1-6]\b|\bsubtag\b|kielialatunniste|\bnpm run\b/i;
