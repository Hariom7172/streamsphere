try {
  document.documentElement.dataset.theme = localStorage.getItem("streamsphere:theme") === "light" ? "light" : "dark";
} catch { /* Use the default dark palette when storage is blocked. */ }
