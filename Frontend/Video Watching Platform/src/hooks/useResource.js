import { useEffect, useState } from "react";
import api, { messageFor } from "../services/api";

export function useResource(path) {
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.get(path, { signal }).then(({ data }) => {
      if (!signal.aborted) setState({ path, version, data: data.data });
    }).catch(error => {
      if (!signal.aborted) setState({ path, version, error: messageFor(error) });
    });
    return () => controller.abort();
  }, [path, version]);
  const loading = state.path !== path || state.version !== version;
  return {
    loading, data: loading ? null : state.data, error: loading ? null : state.error,
    reload: () => setVersion(n => n + 1),
  };
}

export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run(action) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(messageFor(error));
    } finally {
      setPending(false);
    }
  }
  return { run, pending, error };
}
