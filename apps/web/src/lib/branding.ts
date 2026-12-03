/**
 * Branding: unico punto per il nome del prodotto lato frontend.
 * Il valore arriva da Vite (definito da APP_NAME in fase di build).
 */
export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Glicemate';

/** Eta' minima richiesta alla registrazione (configurabile lato build). */
export const APP_MIN_AGE = Number(import.meta.env.VITE_APP_MIN_AGE || '16');
