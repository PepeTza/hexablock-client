/**
 * Port (DIP): generates unique identifiers, such as the `sessionId` of a
 * queued score (CU-13). Random ids are platform code, so the application gets
 * them through a port (D-19) and tests use fixed ids.
 */
export interface IIdGenerator {
  next(): string;
}
