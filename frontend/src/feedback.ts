/**
 * Feedback channel for testers (issue #15, ADR 0017): an e-mail, so nobody needs a new account and
 * the app keeps no new data. The static pages (/sobre/ and /privacidade/) write the same address;
 * aboutPage.test.ts and privacyPage.test.ts check that they match.
 */
export const FEEDBACK_EMAIL = "pablosousa013@gmail.com";

const SUBJECT = "Listaqui: sugestão ou problema";

export const FEEDBACK_MAILTO = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(SUBJECT)}`;
