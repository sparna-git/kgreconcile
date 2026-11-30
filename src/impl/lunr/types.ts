import lunr from "lunr";

export type SearchMode = "wildcard" | "fuzzy" | "exact";
export type SparqlBinding = Record<string, { value: string }>;
export type FieldBinding = { entity: string; value: string };
export type LegacyBinding = { id: string; label?: string; altLabel?: string };

/** The index of a project: type → the Lunr index of its entities. */
export type TypedIndex = Map<string, lunr.Index>;

/** Key of the group of the entities that have none of the types of the config. */
export const UNTYPED_GROUP = "_untyped";
