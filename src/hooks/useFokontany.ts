import { useEffect, useState } from "react";
import { territoireService } from "../services/api/territoireService";

export type FokontanyOption = { id: string; name: string };

export const useFokontany = () => {
  const [fokontanys, setFokontanys] = useState<FokontanyOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadFokotanys = async () => {
      setIsLoading(true);

      try {
        const data = await territoireService.getAllFokotanys();
        if (cancelled) return;

        const byId = new Map<string, FokontanyOption>();
        for (const item of data) {
          const id = String(item.formatted_id || item.fokotany_id || item.id || "");
          const name = String(item.name || item.nom || "");
          if (id && name && !byId.has(id)) byId.set(id, { id, name });
        }
        setFokontanys([...byId.values()]);
      } catch (error) {
        console.error("Erreur chargement des fokotanys:", error);
        if (!cancelled) setFokontanys([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadFokotanys();

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    fokontanys,
    fokontanyNames: fokontanys.map((fokontany) => fokontany.name),
    isLoading,
  };
};
