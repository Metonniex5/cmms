// Small client-side bridge so the command palette can open dialogs that live on other pages.

export const OPEN_COMMAND_EVENT = 'taskloop:open-command'
export const OPEN_NEW_REQUEST_EVENT = 'taskloop:open-new-request'

let pendingNewRequest = false

export function openCommandPalette() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_COMMAND_EVENT))
}

export function requestNewWorkRequest() {
  pendingNewRequest = true
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OPEN_NEW_REQUEST_EVENT))
}

export function consumePendingNewRequest() {
  const value = pendingNewRequest
  pendingNewRequest = false
  return value
}
