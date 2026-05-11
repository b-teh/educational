import { useState, useEffect, useCallback } from "react";
import { listQuestions, listTopics, listSources } from "../lib/api";

export function useQuestions(filters) {
  const [data,    setData]    = useState({ items: [], total: 0 });
  const [topics,  setTopics]  = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listQuestions(filters);
      setData(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [JSON.stringify(filters)]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  useEffect(() => {
    listTopics().then(setTopics).catch(() => {});
    listSources().then(setSources).catch(() => {});
  }, []);

  return { data, topics, sources, loading, error, refetch: fetchQuestions };
}
