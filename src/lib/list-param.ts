/** A set of choices kept in one link parameter as a comma list, "Be,Si". Unknown names in a link are ignored. */
export const listFrom = <T extends string>(param: string, ids: readonly T[]): T[] => {
  const named = param.split(",");
  return ids.filter((id) => named.includes(id));
};

/** The list after a click on `id`, in the order of `ids`, so one selection always gives the same link. */
export const toggledList = <T extends string>(param: string, ids: readonly T[], id: T): string => {
  const on = listFrom(param, ids);
  return ids.filter((x) => on.includes(x) !== (x === id)).join(",");
};
