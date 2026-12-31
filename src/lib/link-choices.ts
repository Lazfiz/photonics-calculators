import { createContext } from "react";

/** The values each menu of the page accepts from a link, by parameter. Empty outside a calculator page. */
export const LinkChoices = createContext<Readonly<Record<string, readonly string[] | undefined>>>({});
