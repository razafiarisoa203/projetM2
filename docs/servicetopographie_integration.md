# Guide d’intégration frontend — Service Topographie

Contrat d’API v1 : enveloppes **JSend** (`status` / `data` / `error` / `meta`) et pagination simple (`search`, `sortBy`, `sortOrder`, `limit`, `page`).

Ce document est **autonome** : il contient tout ce dont une équipe frontend a besoin pour intégrer le service (URL, contrat de réponse, validation, pagination, endpoints, erreurs, types TypeScript, client `fetch`, hooks React Query, checklist).

---

## 1. Accès rapide

| Élément | Valeur |
|---|---|
| Base URL (développement) | `http://localhost:3003/servicetopographie` |
| Base URL (production) | `https://<gateway>/servicetopographie` |
| Swagger UI | `http://localhost:3003/servicetopographie/docs` |
| OpenAPI JSON | `http://localhost:3003/servicetopographie/docs-json` |
| Health check | `GET /servicetopographie/health` |
| Content-Type | `application/json; charset=utf-8` |
| Préfixe global | `/servicetopographie` (déjà inclus dans la base URL ci-dessus) |

Toutes les routes ci-dessous sont **relatives à la base URL**. Ne pas ajouter une seconde fois le préfixe.

### Résumé des endpoints

| Méthode | Route | Description | Succès |
|---|---|---|---|
| `GET` | `/topos` | Liste paginée | `200` |
| `POST` | `/topos` | Créer un topo | `201` |
| `GET` | `/topos/:id` | Détail (`:id` entier) | `200` |
| `PATCH` | `/topos/:id` | Mise à jour partielle | `200` |
| `DELETE` | `/topos/:id` | Suppression | `200` |
| `GET` | `/health` | Health check | `200` |

### En-têtes et CORS

| En-tête | Rôle |
|---|---|
| `Content-Type: application/json` | Obligatoire sur `POST` / `PATCH` |
| `X-Request-Id: <id>` | Optionnel en entrée ; repris (8–128 caractères `[A-Za-z0-9._:-]`) sinon UUID v4 généré ; **toujours renvoyé** en réponse |
| `Accept: application/json` | Recommandé |

CORS : origines autorisées (`origin: true`, donc notamment `localhost` en dev), méthodes `GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS`, en-têtes `Content-Type, Accept, Authorization, X-Requested-With`, `credentials: true`, préflight `OPTIONS` répondu en `204` (max-age `600`).

> Swagger déclare un schéma `bearer JWT`, mais **aucune route n’est protégée** côté service : l’authentification est assurée par la gateway si nécessaire.

---

## 2. Contrat de réponse

### Succès — ressource unitaire (`GET /:id`, `POST`, `PATCH`)

```json
{
  "status": "success",
  "data": {
    "id_topo": "1A",
    "num_titre": "T001",
    "num_parcelle": "PAR-001",
    "indice": "A",
    "superficie": "1200.50",
    "polygone": {
      "type": "Polygon",
      "coordinates": [
        [
          [47.523, -18.91],
          [47.524, -18.91],
          [47.524, -18.911],
          [47.523, -18.911],
          [47.523, -18.91]
        ]
      ]
    },
    "section_dite": "Section A",
    "caton": "Canton Nord",
    "longitude": "47.521234",
    "latitude": "-18.912345",
    "created_at": "2026-11-27T10:15:30Z",
    "updated_at": "2026-11-27T10:15:30Z"
  },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

> `superficie`, `longitude` et `latitude` sont des colonnes `decimal` PostgreSQL : elles sont sérialisées en **chaînes** (`"1200.50"`), pas en nombres JSON. Convertir avec `Number()` avant tout calcul ou affichage numérique.
>
> `id_topo` est une **chaîne** (ex. `"1A"`), jamais un nombre. Ne pas utiliser `Number(id_topo)`.
>
> `polygone` est un GeoJSON `Polygon` stocké en `jsonb` (WGS84, coordonnées `[longitude, latitude]`, anneau fermé). Pas de PostGIS : le service ne fait aucun calcul spatial côté base.

### Succès — collection paginée (`GET /topos`)

```json
{
  "status": "success",
  "data": [ /* Topo[] */ ],
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "pagination": {
      "total_items": 46,
      "item_count": 10,
      "items_per_page": 10,
      "total_pages": 5,
      "current_page": 1,
      "has_next_page": true,
      "has_previous_page": false
    },
    "filters_applied": { "search": "T001" },
    "sort_applied": ["id_topo"]
  },
  "links": {
    "self": "http://localhost:3003/servicetopographie/topos?sortBy=id_topo&sortOrder=ASC&limit=10&page=1",
    "first": "http://localhost:3003/servicetopographie/topos?sortBy=id_topo&sortOrder=ASC&limit=10&page=1",
    "prev": null,
    "next": "http://localhost:3003/servicetopographie/topos?sortBy=id_topo&sortOrder=ASC&limit=10&page=2",
    "last": "http://localhost:3003/servicetopographie/topos?sortBy=id_topo&sortOrder=ASC&limit=10&page=5",
    "nextpage": 2,
    "previouspage": null,
    "limit": 10,
    "totalpage": 5
  }
}
```

**Champs de `meta.pagination`**

| Champ | Type | Signification |
|---|---|---|
| `total_items` | number | Nombre total d’enregistrements correspondant à la recherche |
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
    "code": "INVALID_QUERY_PARAM",
    "message": "Paramètre de requête invalide : sortBy",
    "details": [
      { "field": "sortBy", "issue": "champ de tri non autorisé" }
    ]
  },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

### Règles garanties

- `status` (`success` | `error`) est **toujours** présent.
- Une erreur n’est **jamais** un `200` ; le code HTTP et `error.code` sont cohérents.
- Une liste vide reste un **200** avec `data: []`, `total_items: 0`, `total_pages: 0`, `prev`/`next`/`nextpage`/`previouspage` à `null`.
- `meta.timestamp` : ISO 8601 UTC **sans millisecondes** (`YYYY-MM-DDTHH:mm:ssZ`).
- `meta.request_id` : repris de `X-Request-Id` si valide, sinon UUID v4 ; idem dans le header de réponse.
- `error.details` est un tableau `[{ field, issue }]` (parfois vide). Aucune stack trace, requête SQL ou donnée interne n’est exposée, même en 500.
- Les clés racines `status` / `data` / `error` / `meta` sont stables ; les noms de champs métier restent en `snake_case`.

---

## 3. Pagination, tri et recherche

Cinq paramètres **plats**, tous optionnels — aucun filtre structuré :

| Paramètre | Défaut | Description |
|---|---|---|
| `search` | — | Terme libre : OR `ILIKE %texte%` insensible à la casse sur les champs de recherche ci-dessous. Aucun joker à fournir par le client. |
| `sortBy` | `id_topo` | **Un seul** champ de tri, obligatoirement dans la whitelist. |
| `sortOrder` | `ASC` | `ASC` ou `DESC` (casse indifférente : `desc` est accepté). |
| `limit` | `10` | Éléments par page. Plafonné à `100`. |
| `page` | `1` | Page 1-based. |

### Normalisation exacte

| Cas | Comportement |
|---|---|
| `limit=0`, `limit=-5`, `limit=abc` | Ramena à `10` |
| `limit=500` | Ramena à `100` (aucune erreur) |
| `page=0`, `page=-2`, `page=abc` | Ramena à `1` |
| Paramètre répété (`?page=1&page=3`) | La **dernière** valeur est utilisée |
| `sortOrder=desc` | Accepté, normalisé en `DESC` |
| `sortOrder=UP` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortOrder"` |
| `sortBy=secret`, `sortBy=latitude`, `sortBy=a,b`, `sortBy=-num_titre` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortBy"` |
| `search=` ou espaces seuls | Aucun filtre, `filters_applied = {}` |
| `search= T001 ` | Espaces de début/fin supprimés |

`skip = (page - 1) * limit`. Anciennes syntaxes `filter[...]`, `search[champ]`, `search[champ][op]`, `sort=-a,b` : **plus interprétées** (et `sortBy` invalide → 400).

### Whitelists distinctes

- **Tri (`sortBy`)** — 6 champs : `id_topo`, `num_titre`, `num_parcelle`, `superficie`, `section_dite`, `caton`.
- **Recherche (`search`)** — 4 champs : `num_titre`, `num_parcelle`, `section_dite`, `caton`.

> `indice`, `longitude`, `latitude` existent dans les données mais ne sont ni triables ni recherchables. `superficie` est triable mais non couverte par `search`.

### Exemples

```text
GET /servicetopographie/topos?page=2&limit=10&sortBy=superficie&sortOrder=DESC
GET /servicetopographie/topos?search=T001
GET /servicetopographie/topos?search=T00&sortBy=num_titre&sortOrder=ASC&page=1&limit=50
```

```ts
const params = new URLSearchParams({
  search: 'T001',
  sortBy: 'num_titre',
  sortOrder: 'DESC',
  page: '1',
  limit: '10',
});

const response = await fetch(`${BASE}/topos?${params}`);
```

`URLSearchParams` encode automatiquement espaces et accents. Pour un termes contenant `%` ou `_`, sachez qu’ils sont des jokers SQL : échappez-les côté client si vous voulez une correspondance littérale.

### Métadonnées de retour

- `meta.filters_applied` : `{"search":"T001"}` si un terme est fourni, sinon `{}`.
- `meta.sort_applied` : `["id_topo"]` ou `["-superficie"]` pour un tri `DESC`.
- `links` : voir §2 ; `nextpage` est l’équivalent numérique de `next`, `previouspage` de `prev`.

---

## 4. Endpoints en détail

### `GET /topos` — liste paginée

Aucun paramètre requis. Voir §2 et §3.

```bash
curl "http://localhost:3003/servicetopographie/topos?search=T001&sortBy=num_titre&sortOrder=DESC&limit=10&page=1" \
  -H 'X-Request-Id: front-abc123'
```

### `POST /topos` — création

| Champ | Type JSON | Requis | Validation | Exemple | Type en base |
|---|---|---|---|---|---|
| `num_titre` | string | oui | `IsString`, `IsNotEmpty` | `"T001"` | `varchar` |
| `num_parcelle` | string | oui | `IsString`, `IsNotEmpty` | `"PAR-001"` | `varchar` |
| `superficie` | number | oui | `IsNumber`, `IsNotEmpty` | `1200.5` | `decimal(12,2)` |
| `indice` | string | non | `IsString`, `IsOptional` | `"A"` | `varchar` nullable |
| `section_dite` | string | non | `IsString`, `IsOptional` | `"Section A"` | `varchar` nullable |
| `caton` | string | non | `IsString`, `IsOptional` | `"Canton Nord"` | `varchar` nullable |
| `longitude` | number | non | `IsNumber`, `IsOptional` | `47.521234` | `decimal(10,6)` nullable |
| `latitude` | number | non | `IsNumber`, `IsOptional` | `-18.912345` | `decimal(10,6)` nullable |

**Champs interdits** : le pipe global applique `whitelist: true` + `forbidNonWhitelisted: true`. Envoyer `id_topo` ou une clé inconnue dans le corps donne `400 VALIDATION_ERROR` avec `details[0].field` = nom de la clé.

```bash
curl -X POST http://localhost:3003/servicetopographie/topos \
  -H 'Content-Type: application/json' \
  -d '{"num_titre":"T001","num_parcelle":"PAR-001","superficie":1200.5,"caton":"Canton Nord"}'
```

Réponse `201` : enveloppe avec `data` = Topo créé (cf. §2). Réponses d’erreur : `400 VALIDATION_ERROR`, `409 CONFLICT_ERROR`.

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Les données fournies sont invalides",
    "details": [
      { "field": "num_titre", "issue": "num_titre should not be empty" },
      { "field": "superficie", "issue": "superficie must be a number conforming to the specified constraints" }
    ]
  },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

### `GET /topos/:id` — détail

`:id` est un **entier** (`ParseIntPipe`) : `/topos/1`. Réponses : `200`, `404 NOT_FOUND` (`Topo avec l'ID 999 non trouvé`), `400 BAD_REQUEST` si l’ID n’est pas numérique.

### `PATCH /topos/:id` — mise à jour partielle

Corps = sous-ensemble des champs de `POST` (`UpdateTopoDto = PartialType(CreateTopoDto)`), tous optionnels. Le service charge l’entité, applique `Object.assign`, puis sauvegarde. Un corps vide est accepté et renvoie l’entité inchangée. Réponses : `200`, `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 CONFLICT_ERROR`.

```bash
curl -X PATCH http://localhost:3003/servicetopographie/topos/1 \
  -H 'Content-Type: application/json' \
  -d '{"superficie":1300.75,"caton":"Canton Sud"}'
```

### `DELETE /topos/:id` — suppression

Réponse `200` :

```json
{
  "status": "success",
  "data": { "message": "Topo supprimé avec succès" },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

Réponses d’erreur : `404 NOT_FOUND`, `400 BAD_REQUEST` si ID non numérique.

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

Codes produits par le filtre global. `INVALID_QUERY_PARAM`, `VALIDATION_ERROR`, `ENTITY_NOT_FOUND` et `CONFLICT_ERROR` sont explicites ; les autres sont dérivés du statut HTTP.

| HTTP | `error.code` | Cas typique |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Champ manquant/invalide ou clé inconnue dans le corps ; `details[]` indique chaque champ |
| 400 | `BAD_REQUEST` | ID non numérique (`/topos/abc`) |
| 400 | `INVALID_QUERY_PARAM` | `?sortBy=password`, `?sortOrder=UP` |
| 401 | `UNAUTHORIZED` | Refus d’accès (gateway) |
| 403 | `FORBIDDEN` | Accès interdit (gateway) |
| 404 | `NOT_FOUND` | Topo inexistant |
| 404 | `ENTITY_NOT_FOUND` | Entité introuvable via TypeORM |
| 405 | `METHOD_NOT_ALLOWED` | Méthode HTTP non supportée |
| 409 | `CONFLICT` | Conflit explicite |
| 409 | `CONFLICT_ERROR` | Violation d’unicité PostgreSQL (`23505`) |
| 413 | `PAYLOAD_TOO_LARGE` | Corps trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` incorrect |
| 422 | `UNPROCESSABLE_ENTITY` | Corps incompréhensible |
| 429 | `TOO_MANY_REQUESTS` | Limitation de débit (gateway) |
| 500 | `INTERNAL_SERVER_ERROR` | Erreur interne, message générique en production |
| 502 | `BAD_GATEWAY` | Dépendance externe indisponible |
| 503 | `SERVICE_UNAVAILABLE` | Service indisponible |
| 504 | `GATEWAY_TIMEOUT` | Timeout gateway |

Pour afficher un message à l’utilisateur : utiliser `error.message` ; pour un formulaire, mapper `error.details` (`field` → `issue`). Toujours journaliser `meta.request_id`.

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

export interface TopoPolygon {
  type: 'Polygon';
  /** Anneaux `[longitude, latitude]` (WGS84), anneau extérieur fermé. */
  coordinates: number[][][];
}

export interface Topo {
  id_topo: string;
  num_titre: string;
  num_parcelle: string;
  indice?: string | null;
  superficie: string; // decimal sérialisé en chaîne
  polygone?: TopoPolygon | null;
  section_dite?: string | null;
  caton?: string | null;
  longitude?: string | null;
  latitude?: string | null;
  created_at: string;
  updated_at: string;
}

export type CreateTopoDto = Pick<Topo, 'id_topo' | 'num_titre' | 'num_parcelle'> &
  Partial<Pick<Topo, 'indice' | 'superficie' | 'polygone' | 'section_dite' | 'caton' | 'longitude' | 'latitude'>>;

export type UpdateTopoDto = Partial<CreateTopoDto>;

export const TOPO_SORT_FIELDS = [
  'id_topo', 'num_titre', 'num_parcelle', 'superficie', 'section_dite', 'caton',
] as const;
export const TOPO_SEARCH_FIELDS = [
  'num_titre', 'num_parcelle', 'section_dite', 'caton',
] as const;
export type TopoSortField = (typeof TOPO_SORT_FIELDS)[number];

export interface TopoListParams {
  search?: string;
  sortBy?: TopoSortField;
  sortOrder?: 'ASC' | 'DESC';
  limit?: number;
  page?: number;
}
```

---

## 7. Client `fetch` typé

```ts
const BASE = 'http://localhost:3003/servicetopographie';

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

  /** Erreurs indexées par champ, pour un formulaire. */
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

export function buildTopoQuery(params: TopoListParams = {}): URLSearchParams {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  query.set('sortBy', params.sortBy ?? 'id_topo');
  query.set('sortOrder', params.sortOrder ?? 'ASC');
  query.set('limit', String(Math.min(params.limit ?? 10, 100)));
  query.set('page', String(params.page ?? 1));
  return query;
}

export const topoApi = {
  list: (params: TopoListParams = {}) =>
    fetch(`${BASE}/topos?${buildTopoQuery(params)}`).then(
      (r) => r.json() as Promise<ApiList<Topo>>,
    ),
  get: (id: number) => envelope<Topo>(`/topos/${id}`),
  create: (dto: CreateTopoDto) =>
    envelope<Topo>('/topos', { method: 'POST', body: JSON.stringify(dto) }),
  update: (id: number, dto: UpdateTopoDto) =>
    envelope<Topo>(`/topos/${id}`, { method: 'PATCH', body: JSON.stringify(dto) }),
  remove: (id: number) =>
    envelope<{ message: string }>(`/topos/${id}`, { method: 'DELETE' }),
};
```

### Hooks React Query

```tsx
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export function useTopos(params: TopoListParams) {
  return useQuery({
    queryKey: ['topos', params],
    queryFn: () => topoApi.list(params),
    placeholderData: keepPreviousData, // évite le clignotement lors du changement de page
  });
}

export function useTopo(id: number) {
  return useQuery({ queryKey: ['topo', id], queryFn: () => topoApi.get(id), enabled: Number.isFinite(id) });
}

export function useSaveTopo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id?: number; dto: CreateTopoDto | UpdateTopoDto }) =>
      id === undefined ? topoApi.create(dto as CreateTopoDto) : topoApi.update(id, dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['topos'] });
    },
  });
}

export function useDeleteTopo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => topoApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['topos'] });
    },
  });
}
```

### Composant de pagination

```tsx
const { data } = useTopos({ search, sortBy, sortOrder, page, limit: 10 });
const pagination = data?.meta.pagination;
const links = data?.links;

<nav aria-label="Pagination">
  <button disabled={!links?.previouspage} onClick={() => setPage(links!.previouspage!)}>Précédent</button>
  <span>Page {pagination?.current_page} / {pagination?.total_pages}</span>
  <button disabled={!links?.nextpage} onClick={() => setPage(links!.nextpage!)}>Suivant</button>
</nav>
```

Utiliser `nextpage` / `previouspage` pour les numéros, `next` / `prev` si vous appelez directement l’URL.

### Gestion des erreurs de formulaire

```ts
try {
  await saveTopo.mutateAsync({ dto: payload });
} catch (error) {
  if (error instanceof ApiError) {
    setFieldErrors(error.fieldErrors);
    if (error.httpStatus >= 500) {
      setBanner(`Erreur serveur (réf. ${error.requestId}), réessayez plus tard.`);
    }
  }
}
```

---

## 8. Checklist d’intégration

- [ ] Lire `data` (et non la racine de la réponse) pour les ressources.
- [ ] Vérifier `response.ok` / `status === 'success'` avant d’utiliser `data`.
- [ ] Construire les 5 paramètres avec `URLSearchParams` (`sortBy` + `sortOrder`, pas de `sort` composite).
- [ ] Utiliser `meta.pagination` pour l’affichage et `links.nextpage` / `previouspage` pour la navigation.
- [ ] Convertir `superficie`, `longitude`, `latitude` avec `Number()` avant calcul.
- [ ] Afficher `error.details` sous les champs de formulaire en cas de `VALIDATION_ERROR`.
- [ ] Tracer `meta.request_id` (et le header `X-Request-Id`) dans les logs frontend.
- [ ] Prévoir un état « liste vide » distinct d’un état d’erreur (200 + `data: []`).
- [ ] Ne pas envoyer d’ID auto-incrémenté dans `POST` (champ interdit par le pipe de validation).
