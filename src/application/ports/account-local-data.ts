/**
 * Port (DIP, ISP): one kind of data the phone keeps for an account, as
 * `LogoutUseCase` sees it (RN-42, CU-11). Each local store that holds account
 * data implements it next to its own port (the score outbox, the progress
 * sync outbox, the saved progress), so logging out asks every one of them
 * the same two questions without knowing what they store. A new kind of
 * account data, such as the suspended games of HU34, is one more store
 * passed to the use case in the composition root (OCP).
 */
export interface IAccountLocalData {
  /** How many items of `userId` are still waiting to reach the server. */
  countUnsent(userId: string): Promise<number>;
  /** Deletes everything this store keeps on the phone for `userId`. */
  erase(userId: string): Promise<void>;
}
