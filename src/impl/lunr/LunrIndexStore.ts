import fs from "fs";
import path from "path";
import lunr from "lunr";
import { TypedIndex } from "./types";
import logger from "../../utils/logger";

/**
 * Saves the index of a project to a JSON file and loads it back, one entry per
 * type group:
 *
 *  { "groups": { '<type>': <lunr index>, ... } }
 */
export class LunrIndexStore {
  constructor(private readonly filePath: string) {}

  async exists(): Promise<boolean> {
    try {
      await fs.promises.access(this.filePath);
      return true;
    } catch {
      return false;
    }
  }

  /** The saved index, or null when the file cannot be read or has an older format. */
  async load(): Promise<TypedIndex | null> {
    try {
      logger.info({}, `[lunr-recon] Loading index from "${this.filePath}"…`);
      const raw = JSON.parse(
        await fs.promises.readFile(this.filePath, "utf-8"),
      );

      if (!raw.groups) {
        logger.warn(
          {},
          `[lunr-recon] Index file without type groups — rebuilding from SPARQL.`,
        );
        return null;
      }

      const groups: TypedIndex = new Map();
      for (const [key, index] of Object.entries(
        raw.groups as Record<string, object>,
      )) {
        groups.set(key, lunr.Index.load(index));
      }

      logger.info({}, `[lunr-recon] Index loaded: ${groups.size} group(s).`);
      return groups;
    } catch {
      logger.warn(
        {},
        "[lunr-recon] Failed to load cache file — rebuilding from SPARQL.",
      );
      return null;
    }
  }

  async save(groups: TypedIndex): Promise<void> {
    try {
      await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });

      // Stream the JSON to disk instead of building one giant string in memory:
      // each Lunr index is serialized on its own, and the names one by one, so
      // the full JSON string never exists in RAM at once.
      const stream = fs.createWriteStream(this.filePath, { encoding: "utf-8" });
      const write = (chunk: string): Promise<void> =>
        new Promise((resolve, reject) => {
          stream.write(chunk, (err) => (err ? reject(err) : resolve()));
        });

      await write(`{"groups":{`);
      let first = true;
      for (const [key, index] of groups) {
        await write(
          `${first ? "" : ","}${JSON.stringify(key)}:${JSON.stringify(index.toJSON())}`,
        );
        first = false;
      }
      await write("}}");

      await new Promise<void>((resolve, reject) => {
        stream.end((err?: Error | null) => (err ? reject(err) : resolve()));
      });
      logger.info({}, `[lunr-recon] Index saved → "${this.filePath}"`);
    } catch {
      logger.warn({}, "[lunr-recon] Failed to save index.");
    }
  }
}
