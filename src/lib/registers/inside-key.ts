/** How a coolie is named in the "inside" lists: "S:12" (Siros list) / "C:12" (College list). Safe for the browser. */
export const coolieKey = (list: "SIROS" | "COLLEGE", no: string | number) => `${list === "COLLEGE" ? "C" : "S"}:${String(no).trim()}`;
