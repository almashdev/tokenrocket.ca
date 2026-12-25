/** Which menu groups a person opened or closed, kept in a cookie as "leads.1_money.0". Anything else in it is ignored. */
export const NAV_COOKIE = "tr_nav"
export const readOpen = (raw: string | undefined): Record<string, boolean> =>
  Object.fromEntries((raw ?? "").slice(0, 200).split("_").map((x) => /^([a-z]{2,12})\.([01])$/.exec(x)).filter((m) => m !== null).map((m) => [m[1]!, m[2] === "1"]))
export const writeOpen = (open: Record<string, boolean>): string => Object.entries(open).map(([k, v]) => `${k}.${v ? 1 : 0}`).join("_")
