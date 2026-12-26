/**
 * Details the legal pages use. Update these before launch (and have a lawyer review /terms and
 * /privacy): the business's legal name and the province whose laws apply.
 */
export const LEGAL = {
  /** e.g. "Roost Powersports Inc." */
  entity: "Roost",
  /** e.g. "Alberta". Leave empty to say only "Canada". */
  province: "",
  updated: "December 26, 2026",
};

/** "Roost Powersports Inc. ("Roost", "we")", or just "Roost ("we")" until a legal name is set. */
export const legalWho = () => (LEGAL.entity === "Roost" ? `Roost ("we")` : `${LEGAL.entity} ("Roost", "we")`);
