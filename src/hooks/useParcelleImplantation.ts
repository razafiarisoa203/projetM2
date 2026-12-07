import { useEffect, useState } from 'react';
import { territoireService } from '../services/api/territoireService';

// Comparaison tolérante des libellés (casse, accents, tirets, espaces)
const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[-_'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const ID_FIELDS = ['formatted_id', 'region_id', 'commune_id', 'id'];

// Trouve l'entrée correspondant à un identifiant ou, à défaut, à un nom
const findMatch = (items, candidates) => {
  const values = candidates.filter((v) => v !== undefined && v !== null && v !== '');
  if (values.length === 0) return null;

  const byId = items.find((item) =>
    ID_FIELDS.some((field) =>
      values.some((v) => item[field] !== undefined && item[field] !== null && String(item[field]) === String(v))
    )
  );
  if (byId) return byId;

  const names = values.map(normalize);
  return items.find((item) => names.includes(normalize(item.name || item.nom))) || null;
};

const getRegionId = (region) => region.formatted_id || region.region_id || region.id;
const getCommuneId = (commune) => commune.formatted_id || commune.commune_id || commune.id;

/**
 * Déduit la région et la commune (identifiants du Service Territoire)
 * à partir de la parcelle sélectionnée à l'étape 1 (Service Terrain).
 *
 * status : 'idle' (aucune parcelle) | 'loading' | 'resolved' | 'error'
 */
export function useParcelleImplantation(parcelle, setSelectedRegion, setSelectedCommune) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [regionName, setRegionName] = useState('');
  const [communeName, setCommuneName] = useState('');

  const regionKey = parcelle ? `${parcelle.region_id ?? ''}|${parcelle.region ?? ''}` : '';
  const communeKey = parcelle ? `${parcelle.commune_id ?? ''}|${parcelle.commune ?? ''}` : '';

  useEffect(() => {
    setSelectedRegion('');
    setSelectedCommune('');
    setRegionName('');
    setCommuneName('');
    setError('');

    if (!parcelle) {
      setStatus('idle');
      return;
    }

    const regionCandidates = [parcelle.region_id, parcelle.region];
    const communeCandidates = [parcelle.commune_id, parcelle.commune];

    if (!regionCandidates.some(Boolean) || !communeCandidates.some(Boolean)) {
      setStatus('error');
      setError("La parcelle sélectionnée ne précise pas sa région ou sa commune.");
      return;
    }

    let cancelled = false;
    setStatus('loading');

    (async () => {
      try {
        const regions = await territoireService.getRegions();
        const region = findMatch(regions, regionCandidates);
        if (cancelled) return;
        if (!region) {
          setStatus('error');
          setError(`Région « ${parcelle.region || parcelle.region_id} » introuvable dans le référentiel territorial.`);
          return;
        }

        const regionId = getRegionId(region);
        const communes = await territoireService.getCommunesByRegion(regionId);
        const commune = findMatch(communes, communeCandidates);
        if (cancelled) return;

        setSelectedRegion(regionId);
        setRegionName(region.name || parcelle.region || '');

        if (!commune) {
          setStatus('error');
          setError(`Commune « ${parcelle.commune || parcelle.commune_id} » introuvable dans la région ${region.name || ''}.`);
          return;
        }

        setSelectedCommune(getCommuneId(commune));
        setCommuneName(commune.name || parcelle.commune || '');
        setStatus('resolved');
      } catch (err) {
        if (cancelled) return;
        console.error("Erreur lors de la déduction de l'implantation :", err);
        setStatus('error');
        setError("Impossible de déterminer automatiquement la région et la commune de la parcelle.");
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionKey, communeKey]);

  return { status, error, regionName, communeName };
}
