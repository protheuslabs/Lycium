export const REQUEST_ACCOUNT_OPEN_EVENT = "lycium:open-account";

export function requestAccountOpen() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(REQUEST_ACCOUNT_OPEN_EVENT));
}
