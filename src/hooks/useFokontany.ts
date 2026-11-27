// src/hooks/useFokontany.ts
import { useEffect, useState } from "react";
import { territoireService } from "../services/api/territoireService";

export const useFokontany = () => {
  const [fokontanyNames, setFokontanyNames] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadFokotanys = async () => {
      setIsLoading(true);

      try {
        const fokotanys = await territoireService.getAllFokotanys();
        if (!cancelled) {
          setFokontanyNames(
            fokotanys
              .map((fokotany: any) => fokotany.name || fokotany.nom)
              .filter((name: string | undefined): name is string => Boolean(name))
          );
        }
      } catch (error) {
        console.error("Erreur chargement des fokotanys:", error);
        if (!cancelled) setFokontanyNames([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadFokotanys();

    return () => {
      cancelled = true;
    };
  }, []);

  return { fokontanyNames, isLoading };
};