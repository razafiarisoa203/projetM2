# Guide d’intégration frontend — Service Domaine

Contrat d’API v1 : enveloppes **JSend** (`status` / `data` / `error` / `meta`) et pagination simple (`search`, `sortBy`, `sortOrder`, `limit`, `page`).

Ce document est **autonome** : URL, contrat de réponse, validation, pagination, endpoints, erreurs, types TypeScript, client `fetch`, hooks React Query et checklist.

---

## 1. Accès rapide

| Élément | Valeur |
|---|---|
| Base URL (développement) | `http://localhost:3002/servicedomaine` |
| Base URL (production) | `https://<gateway>/servicedomaine` |
| Swagger UI | `http://localhost:3002/servicedomaine/docs` |
| OpenAPI JSON | `http://localhost:3002/servicedomaine/docs-json` |
| Health check | `GET /servicedomaine/health` |
| Content-Type | `application/json; charset=utf-8` |
| Préfixe global | `/servicedomaine` (déjà inclus dans la base URL ci-dessus) |

Toutes les routes ci-dessous sont **relatives à la base URL**. Ne pas ajouter une seconde fois le préfixe.

### Résumé des endpoints

| Méthode | Route | Description | Succès |
|---|---|---|---|
| `GET` | `/domaines` | Liste paginée | `200` |
| `POST` | `/domaines` | Créer un domaine | `201` |
| `GET` | `/domaines/:id_domaine` | Détail (`:id_domaine` chaîne) | `200` |
| `PATCH` | `/domaines/:id_domaine` | Mise à jour partielle | `200` |
| `DELETE` | `/domaines/:id_domaine` | Suppression | `200` |
| `GET` | `/health` | Health check | `200` |

### En-têtes et CORS

| En-tête | Rôle |
|---|---|
| `Content-Type: application/json` | Obligatoire sur `POST` / `PATCH` |
| `X-Request-Id: <id>` | Optionnel en entrée (8–128 caractères `[A-Za-z0-9._:-]`), sinon UUID v4 ; **toujours renvoyé** en réponse |
| `Accept: application/json` | Recommandé |

CORS : `origin: true`, méthodes `GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS`, en-têtes `Content-Type, Accept, Authorization, X-Requested-With`, `credentials: true`, préflight `OPTIONS` en `204` (max-age `600`).

> Swagger déclare un schéma `bearer JWT`, mais **aucune route n’est protégée** côté service : l’authentification est assurée par la gateway si nécessaire.

---

## 2. Contrat de réponse

### Succès — ressource unitaire

```json
{
  "status": "success",
  "data": { "id_domaine": "1A" },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

Le domaine est une ressource minimale : **un seul champ**, `id_domaine` (chaîne, clé primaire). Il n’y a pas de relation imbriquée dans la réponse.

### Succès — collection paginée (`GET /domaines`)

```json
{
  "status": "success",
  "data": [{ "id_domaine": "1A" }],
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "pagination": {
      "total_items": 12,
      "item_count": 10,
      "items_per_page": 10,
      "total_pages": 2,
      "current_page": 1,
      "has_next_page": true,
      "has_previous_page": false
    },
    "filters_applied": { "search": "A" },
    "sort_applied": ["id_domaine"]
  },
  "links": {
    "self": "http://localhost:3002/servicedomaine/domaines?sortBy=id_domaine&sortOrder=ASC&limit=10&page=1",
    "first": "http://localhost:3002/servicedomaine/domaines?sortBy=id_domaine&sortOrder=ASC&limit=10&page=1",
    "prev": null,
    "next": "http://localhost:3002/servicedomaine/domaines?sortBy=id_domaine&sortOrder=ASC&limit=10&page=2",
    "last": "http://localhost:3002/servicedomaine/domaines?sortBy=id_domaine&sortOrder=ASC&limit=10&page=2",
    "nextpage": 2,
    "previouspage": null,
    "limit": 10,
    "totalpage": 2
  }
}
```

**Champs de `meta.pagination`**

| Champ | Type | Signification |
|---|---|---|
| `total_items` | number | Nombre total de domaines correspondant à la recherche |
| `item_count` | number | Nombre d’éléments dans `data` pour cette page |
| `items_per_page` | number | Taille de page effective |
| `total_pages` | number | `ceil(total_items / items_per_page)`, `0` si vide |
| `current_page` | number | Page courante (1-based) |
| `has_next_page` | boolean | `current_page < total_pages` |
| `has_previous_page` | boolean | `current_page > 1` |

**Champs de `links`**

| Champ | Type | Signification |
|---|---|---|
| `self`, `first`, `last` | string | URL absolues de la page courante / première / dernière |
| `prev`, `next` | string \| null | URL de la page précédente / suivante, `null` si absente |
| `nextpage` | number \| null | Numéro de la page suivante |
| `previouspage` | number \| null | Numéro de la page précédente |
| `limit` | number | Taille de page effective |
| `totalpage` | number | Nombre total de pages (`0` si vide) |

Les URL sont reconstruites depuis `X-Forwarded-Proto` / `X-Forwarded-Host` si présents, sinon depuis la requête. Elles **conservent `search`, `sortBy`, `sortOrder`** et ne modifient que `page` / `limit`.

### Erreur

```json
{
  "status": "error",
  "error": {
    "code": "CONFLICT",
    "message": "Le domaine avec l'ID 1A existe déjà",
    "details": []
  },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

### Règles garanties

- `status` (`success` | `error`) est **toujours** présent ; une erreur n’est **jamais** un `200`.
- Une liste vide reste un **200** avec `data: []`, `total_items: 0`, `total_pages: 0`, `prev`/`next`/`nextpage`/`previouspage` à `null`.
- `meta.timestamp` : ISO 8601 UTC **sans millisecondes** (`YYYY-MM-DDTHH:mm:ssZ`).
- `meta.request_id` : repris de `X-Request-Id` si valide, sinon UUID v4 ; idem dans le header de réponse.
- `error.details` est `[{ field, issue }]` (souvent vide ici, car les conflits ne portent pas sur un champ). Aucune stack trace ni requête SQL n’est exposée.
- Les clés racines `status` / `data` / `error` / `meta` sont stables ; le champ métier reste `id_domaine`.

---

## 3. Pagination, tri et recherche

Cinq paramètres **plats**, tous optionnels — aucun filtre structuré :

| Paramètre | Défaut | Description |
|---|---|---|
| `search` | — | `?search=A` : `ILIKE %A%` insensible à la casse sur `id_domaine`. Aucun joker à fournir. |
| `sortBy` | `id_domaine` | **Un seul** champ de tri : `id_domaine` uniquement. |
| `sortOrder` | `ASC` | `ASC` ou `DESC` (casse indifférente). |
| `limit` | `10` | Éléments par page, plafonnés à `100`. |
| `page` | `1` | Page 1-based. |

### Whitelist unique

`id_domaine` est le **seul** champ autorisé, pour `sortBy` comme pour `search`. Tout autre champ est rejeté :

- `?sortBy=autre` → `400 INVALID_QUERY_PARAM`, `details[0].field = "sortBy"`.
- `?sortOrder=UP` → `400 INVALID_QUERY_PARAM`, `details[0].field = "sortOrder"`.

### Normalisation exacte

| Cas | Comportement |
|---|---|
| `limit=0`, `limit=-5`, `limit=abc` | Ramena à `10` |
| `limit=500` | Ramena à `100` (aucune erreur) |
| `page=0`, `page=-2`, `page=abc` | Ramena à `1` |
| Paramètre répété | La **dernière** valeur est utilisée |
| `sortOrder=desc` | Accepté, normalisé en `DESC` |
| `search=` ou espaces seuls | Aucun filtre, `filters_applied = {}` |
| `search= 1a ` | Espaces supprimés ; la recherche reste insensible à la casse |

`skip = (page - 1) * limit`. Anciennes syntaxes `filter[...]`, `search[champ]`, `search[champ][op]`, `sort=-a,b` : **plus interprétées**.

### Exemples

```text
GET /servicedomaine/domaines?page=2&limit=50&sortBy=id_domaine&sortOrder=DESC
GET /servicedomaine/domaines?search=A
GET /servicedomaine/domaines?search=A&sortBy=id_domaine&sortOrder=ASC&page=1&limit=10
```

```ts
const params = new URLSearchParams({
  search: 'A',
  sortBy: 'id_domaine',
  sortOrder: 'DESC',
  page: '1',
  limit: '10',
});
fetch(`${BASE}/domaines?${params}`);
```

- `meta.filters_applied` : `{"search":"A"}` si un terme est fourni, sinon `{}`.
- `meta.sort_applied` : `["id_domaine"]` ou `["-id_domaine"]` si `sortOrder=DESC`.
- `links` : conserve `search`, `sortBy`, `sortOrder` et ne modifie que `page` / `limit` ; fournit aussi `nextpage`, `previouspage`, `limit`, `totalpage`.

> Comme le domaine ne contient qu’un identifiant court, `search=A` renvoie beaucoup de résultats. Prévoir un terme suffisamment discriminant dans l’UI (ex. `1A` plutôt que `A`).

---

## 4. Endpoints en détail

### `GET /domaines` — liste paginée

Aucun paramètre requis. Voir §2 et §3.

```bash
curl "http://localhost:3002/servicedomaine/domaines?search=1A&sortBy=id_domaine&sortOrder=DESC&limit=10&page=1" \
  -H 'X-Request-Id: front-abc123'
```

### `POST /domaines` — création

| Champ | Type JSON | Requis | Validation | Exemple | Type en base |
|---|---|---|---|---|---|
| `id_domaine` | string | oui | `IsString`, `IsNotEmpty` | `"1A"` (lettres et/ou chiffres) | `varchar`, clé primaire |

Le pipe global applique `whitelist: true` + `forbidNonWhitelisted: true` : toute clé supplémentaire dans le corps donne `400 VALIDATION_ERROR` avec `details[0].field` = nom de la clé. Il n’y a pas de format regex imposé au-delà de « chaîne non vide » : la cohérence avec les références terrain est à assurer côté UI.

```bash
curl -X POST http://localhost:3002/servicedomaine/domaines \
  -H 'Content-Type: application/json' \
  -d '{"id_domaine":"1A"}'
```

Réponse `201` : enveloppe avec `data` = `{ "id_domaine": "1A" }`.

Erreurs : `400 VALIDATION_ERROR` (champ vide ou non chaîne), `409 CONFLICT` (ID déjà présent — le service vérifie l’existence avant insertion et lève `ConflictException`).

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Les données fournies sont invalides",
    "details": [
      { "field": "id_domaine", "issue": "id_domaine should not be empty" }
    ]
  },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

### `GET /domaines/:id_domaine` — détail

`:id_domaine` est une **chaîne** : `/domaines/1A`. Encoder l’ID avec `encodeURIComponent()` s’il contient des caractères spéciaux. Réponses : `200`, `404 NOT_FOUND` (`Domaine avec l'ID … non trouvé`).

### `PATCH /domaines/:id_domaine` — mise à jour partielle

`UpdateDomaineDto = PartialType(OmitType(CreateDomaineDto, ['id_domaine']))` : techniquement, le DTO d’update **n’attend aucun champ connu**. Envoyer `{ "id_domaine": "2A" }` est rejeté en `400 VALIDATION_ERROR` (`forbidNonWhitelisted: true`), car `id_domaine` est omission du DTO de mise à jour.

En pratique : **le PATCH est un no-op** (`200`, domaine inchangé). Pour « renommer » un domaine, il faut `DELETE` puis `POST` avec le nouvel ID — en vérifiant au préalable qu’aucun terrain ne référence l’ancien ID.

```text
PATCH /servicedomaine/domaines/1A   Corps : {}   → 200, data inchangée
PATCH /servicedomaine/domaines/1A   Corps : {"id_domaine":"2A"} → 400 VALIDATION_ERROR
                                   details: [{ "field": "id_domaine", "issue": "property id_domaine should not exist" }]
```

Réponses : `200`, `400 VALIDATION_ERROR`, `404 NOT_FOUND`.

### `DELETE /domaines/:id_domaine` — suppression

```json
{
  "status": "success",
  "data": {
    "message": "Domaine supprimé avec succès",
    "id_domaine": "1A"
  },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

Réponses : `200`, `404 NOT_FOUND`.

> **Attention aux références** : un terrain peut référencer ce domaine via `id_domaine`. Le service domaine ne vérifie pas ces dépendances. Côté `serviceterrain`, une référence devenue invalide renvoie `404 NOT_FOUND` à la création/modification d’un terrain. Prévoir une validation croisée dans l’UI avant suppression.

### `GET /health`

```json
{
  "status": "success",
  "data": { "status": "ok" },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

> Le health check passe également par l’enveloppe standard : lire `data.status`, pas la racine.

---

## 5. Codes d’erreur

| HTTP | `error.code` | Cas typique |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `id_domaine` vide/non chaîne, ou clé inconnue dans le corps (y compris sur PATCH) |
| 400 | `BAD_REQUEST` | Requête mal formée |
| 400 | `INVALID_QUERY_PARAM` | `?sortBy=autre`, `?sortOrder=UP` |
| 401 | `UNAUTHORIZED` | Refus d’accès (gateway) |
| 403 | `FORBIDDEN` | Accès interdit (gateway) |
| 404 | `NOT_FOUND` | Domaine inexistant |
| 404 | `ENTITY_NOT_FOUND` | Entité introuvable via TypeORM |
| 405 | `METHOD_NOT_ALLOWED` | Méthode HTTP non supportée |
| 409 | `CONFLICT` | ID déjà utilisé (vérification explicite du service) |
| 409 | `CONFLICT_ERROR` | Violation d’unicité PostgreSQL (`23505`) |
| 413 | `PAYLOAD_TOO_LARGE` | Corps trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` incorrect |
| 422 | `UNPROCESSABLE_ENTITY` | Corps incompréhensible |
| 429 | `TOO_MANY_REQUESTS` | Limitation de débit (gateway) |
| 500 | `INTERNAL_SERVER_ERROR` | Erreur interne (message générique en production) |
| 502 | `BAD_GATEWAY` | Dépendance externe indisponible |
| 503 | `SERVICE_UNAVAILABLE` | Service indisponible |
| 504 | `GATEWAY_TIMEOUT` | Timeout gateway |

Toujours mapper `error.details` sur les champs du formulaire et journaliser `meta.request_id`.

---

## 6. Types TypeScript (à copier)

```ts
export interface ApiMeta {
  timestamp: string; // YYYY-MM-DDTHH:mm:ssZ
  request_id: string;
}

export interface ApiPagination {
  total_items: number;
  item_count: number;
  items_per_page: number;
  total_pages: number;
  current_page: number;
  has_next_page: boolean;
  has_previous_page: boolean;
}

export interface ApiLinks {
  self: string;
  first: string;
  prev: string | null;
  next: string | null;
  last: string;
  nextpage: number | null;
  previouspage: number | null;
  limit: number;
  totalpage: number;
}

export interface ApiSuccess<T> {
  status: 'success';
  data: T;
  meta: ApiMeta;
}

export interface ApiList<T> {
  status: 'success';
  data: T[];
  meta: ApiMeta & {
    pagination: ApiPagination;
    filters_applied: Record<string, unknown>;
    sort_applied: string[];
  };
  links: ApiLinks;
}

export interface ApiErrorDetail {
  field: string;
  issue: string;
}

export interface ApiErrorBody {
  status: 'error';
  error: { code: string; message: string; details: ApiErrorDetail[] };
  meta: ApiMeta;
}

export interface Domaine {
  id_domaine: string;
}

export const DOMAINE_SORT_FIELD = 'id_domaine' as const;
export const DOMAINE_SEARCH_FIELD = 'id_domaine' as const;

export interface DomaineListParams {
  search?: string;
  sortBy?: 'id_domaine';
  sortOrder?: 'ASC' | 'DESC';
  limit?: number;
  page?: number;
}
```

---

## 7. Client `fetch` typé

```ts
const BASE = 'http://localhost:3002/servicedomaine';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly details: ApiErrorDetail[],
    public readonly httpStatus: number,
    public readonly requestId: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.field, d.issue]));
  }
}

async function envelope<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = (await response.json()) as ApiSuccess<T> | ApiErrorBody;

  if (!response.ok || body.status === 'error') {
    const error = body as ApiErrorBody;
    throw new ApiError(
      error.error?.code ?? 'UNKNOWN_ERROR',
      error.error?.message ?? response.statusText,
      error.error?.details ?? [],
      response.status,
      error.meta?.request_id ?? '',
    );
  }

  return (body as ApiSuccess<T>).data;
}

export function buildDomaineQuery(params: DomaineListParams = {}): URLSearchParams {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  query.set('sortBy', 'id_domaine');
  query.set('sortOrder', params.sortOrder ?? 'ASC');
  query.set('limit', String(Math.min(params.limit ?? 10, 100)));
  query.set('page', String(params.page ?? 1));
  return query;
}

export const domaineApi = {
  list: (params: DomaineListParams = {}) =>
    fetch(`${BASE}/domaines?${buildDomaineQuery(params)}`).then(
      (r) => r.json() as Promise<ApiList<Domaine>>,
    ),
  get: (id: string) =>
    envelope<Domaine>(`/domaines/${encodeURIComponent(id)}`),
  create: (id_domaine: string) =>
    envelope<Domaine>('/domaines', {
      method: 'POST',
      body: JSON.stringify({ id_domaine }),
    }),
  update: (_id: string) => Promise.resolve(null), // PATCH est un no-op : voir §4
  remove: (id: string) =>
    envelope<{ message: string; id_domaine: string }>(
      `/domaines/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
};
```

### Hooks React Query

```tsx
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export function useDomaines(params: DomaineListParams) {
  return useQuery({
    queryKey: ['domaines', params],
    queryFn: () => domaineApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useDomaine(id: string | undefined) {
  return useQuery({
    queryKey: ['domaine', id],
    queryFn: () => domaineApi.get(id!),
    enabled: Boolean(id),
  });
}

export function useCreateDomaine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id_domaine: string) => domaineApi.create(id_domaine),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['domaines'] }),
  });
}

export function useDeleteDomaine() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => domaineApi.remove(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['domaines'] }),
  });
}
```

### Composant de pagination

```tsx
const { data } = useDomaines({ search, page, limit: 10 });
const pagination = data?.meta.pagination;
const links = data?.links;

<nav aria-label="Pagination">
  <button disabled={!links?.previouspage} onClick={() => setPage(links!.previouspage!)}>Précédent</button>
  <span>Page {pagination?.current_page} / {pagination?.total_pages}</span>
  <button disabled={!links?.nextpage} onClick={() => setPage(links!.nextpage!)}>Suivant</button>
</nav>
```

### Gestion des erreurs

```ts
try {
  await createDomaine.mutateAsync(idDomaine);
} catch (error) {
  if (error instanceof ApiError) {
    setFieldErrors(error.fieldErrors);            // ex. { id_domaine: '… should not be empty' }
    if (error.code === 'CONFLICT' || error.code === 'CONFLICT_ERROR') {
      setBanner('Cet identifiant de domaine existe déjà.');
    }
    journaliser(error.requestId);
  }
}
```

---

## 8. Checklist d’intégration

- [ ] Lire les objets dans `data`, pas à la racine.
- [ ] Tester `response.ok` / `status === 'success'`.
- [ ] Construire les 5 paramètres avec `URLSearchParams` (`sortBy` vaut toujours `id_domaine`).
- [ ] Utiliser `meta.pagination` et `links.nextpage` / `previouspage` pour la pagination.
- [ ] Afficher `error.details` pour les erreurs de validation (champ `id_domaine`).
- [ ] Encoder l’ID avec `encodeURIComponent()` dans les URL.
- [ ] Ne pas proposer de « renommage » via `PATCH` : le DTO d’update est vide (voir §4).
- [ ] Vérifier les terrains référençant le domaine avant `DELETE`.
- [ ] Tracer `meta.request_id` dans les logs.
