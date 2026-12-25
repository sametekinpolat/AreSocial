import { z } from "zod";

/**
 * Safe retries (#369). Every draft of a post, comment, message or event gets
 * a key on the device, sent with each try. The server creates one row per key
 * and author, so trying again after a lost answer finds the first one.
 */

/** Left out by app versions from before #369. */
export const ClientKeySchema = z.uuid({ error: "That request isn't valid." }).optional();

/**
 * A new key (UUID v4). It must be unique for one author, not secret, so
 * `Math.random` is enough: the app has no crypto module.
 */
export const newClientKey = (): string =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const digit = Math.floor(Math.random() * 16);
    return (c === "x" ? digit : (digit & 3) | 8).toString(16);
  });

/**
 * Added to the answer when an earlier try with this key was saved with other
 * content: what was saved is returned unchanged, without the latest edits.
 */
export type DraftChanged = { draftChanged?: true };

/** Shown when the form switches to editing what the first try saved. */
export const ALREADY_POSTED_MESSAGE = "Your first try was already posted. Save to update it with your changes.";
/** The same when the post is in another community than the one picked now: posts can't move. */
export const alreadyPostedIn = (communityName: string) =>
  `Your first try was already posted in c/${communityName}, and a post can't move. Save to update it with your changes.`;
/** Events can't be edited yet (#613). */
export const EVENT_ALREADY_CREATED_MESSAGE = "This event was already created, without your latest changes.";
