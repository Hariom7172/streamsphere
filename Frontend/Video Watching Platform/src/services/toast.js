export function toast(message) {
  window.dispatchEvent(new CustomEvent("streamsphere:notice", { detail: message }));
}
