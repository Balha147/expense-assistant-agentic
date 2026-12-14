/** JSON sûr à injecter entre des balises XML dans un prompt (empêche `</statistics>` dans un label). */
export const asPromptData = (value: unknown): string =>
    JSON.stringify(value).replace(/</g, '\\u003c');