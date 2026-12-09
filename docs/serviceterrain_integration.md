# Guide dâ€™intÃ©gration frontend â€” Service Terrain

Contrat dâ€™API v1 : enveloppes **JSend** (`status` / `data` / `error` / `meta`) et pagination simple (`search`, `sortBy`, `sortOrder`, `limit`, `page`).

Ce document est **autonome** : URL, contrat de rÃ©ponse, validation, rÃ©fÃ©rences externes, pagination, endpoints, erreurs, types TypeScript, client `fetch`, hooks React Query et checklist.

---

## 1. AccÃ¨s rapide

| Ã‰lÃ©ment | Valeur |
|---|---|
| Base URL (dÃ©veloppement) | `http://localhost:3004/serviceterrain` |
| Base URL (production) | `https://gateway.tsirylab.com/serviceterrain` |
| Swagger UI | `http://localhost:3004/serviceterrain/docs` |
| OpenAPI JSON | `http://localhost:3004/serviceterrain/docs-json` |
| Health check | `GET /serviceterrain/health` |
| Content-Type | `application/json; charset=utf-8` |
| PrÃ©fixe global | `/serviceterrain` (dÃ©jÃ  inclus dans la base URL ci-dessus) |

Toutes les routes ci-dessous sont **relatives Ã  la base URL**. Ne pas ajouter une seconde fois le prÃ©fixe.

### RÃ©sumÃ© des endpoints

| MÃ©thode | Route | Description | SuccÃ¨s |
|---|---|---|---|
| `GET` | `/terrains` | Liste paginÃ©e (terrains de l'utilisateur) | `200` |
| `GET` | `/terrains/all` | Liste paginÃ©e de tous les terrains (backoffice) | `200` |
| `GET` | `/terrains/commune/:communeId` | Liste paginÃ©e des terrains d'une commune (interservice) | `200` |
| `GET` | `/terrain/commune/:communeId/:id_user` | Liste paginÃ©e de la commune pour un profil authentifiÃ© | `200` |
| `POST` | `/terrains` | CrÃ©er un terrain | `201` |
| `GET` | `/terrains/:id_terrain` | DÃ©tail (`:id_terrain` entier) | `200` |
| `PATCH` | `/terrains/:id_terrain` | Mise Ã  jour partielle | `200` |
| `DELETE` | `/terrains/:id_terrain` | Suppression | `200` |
| `GET` | `/terrains/:id_terrain/documents` | Lister les piÃ¨ces | `200` |
| `POST` | `/terrains/:id_terrain/documents` | Ajouter une piÃ¨ce | `201` |
| `DELETE` | `/terrains/:id_terrain/documents/:id_document` | Supprimer une piÃ¨ce | `200` |
| `GET` | `/terrains/:id_terrain/documents/:id_document/download` | TÃ©lÃ©charger une piÃ¨ce | `200` |
| `GET` | `/terrains/:id_terrain/documents/:id_document/preview` | AperÃ§u protÃ©gÃ© dâ€™une piÃ¨ce | `200` |
| `DELETE` | `/terrains` | Supprimer tous les terrains (backoffice) | `200` |
| `GET` | `/health` | Health check | `200` |

### DÃ©pendances externes

Le service valide les rÃ©fÃ©rences Ã  la crÃ©ation et Ã  la mise Ã  jour. CÃ´tÃ© frontend, prÃ©voir les Ã©crans de sÃ©lection correspondants :

| DÃ©pendance | URL configurÃ©e (dev) | Utilisation |
|---|---|---|
| Service Territoire | `https://gateway.tsirylab.com/serviceterritoire-v2` | Commune, rÃ©gion, district, fokontany ; fournit aussi les libellÃ©s affichÃ©s dans les rÃ©ponses |
| Service Topographie | `http://localhost:3003/servicetopographie` | VÃ©rifie `id_topo` via `GET /topos/:id` |
| Service Domaine | `http://localhost:3002/servicedomaine` | VÃ©rifie `id_domaine` via `GET /domaines/:id` |
| Service Upload | `UPLOAD_URL` (ex. `http://localhost:5012/serviceupload` en local) | Stocke et sert les binaires des piÃ¨ces |

Si une URL dâ€™un service externe nÃ©cessaire aux rÃ©fÃ©rences de terrain nâ€™est pas configurÃ©e ou si ce service est injoignable, le terrain renvoie `502 BAD_GATEWAY`.

`UPLOAD_URL` doit Ãªtre configurÃ©e dans lâ€™environnement de `serviceterrain` et pointer vers une adresse **joignable depuis le processus/container terrain**, terminant par `/serviceupload`. En rÃ©seau Docker, utiliser le nom DNS du service (ex. `http://serviceupload:5012/serviceupload`), pas `localhost` sauf si les deux services partagent rÃ©ellement le mÃªme hÃ´te rÃ©seau. Si cette variable manque, le tÃ©lÃ©chargement/aperÃ§u renvoie `503 SERVICE_UNAVAILABLE`; si le service upload ne rÃ©pond pas, lâ€™erreur est journalisÃ©e et remontÃ©e comme `503` ou `502` selon le cas. Lâ€™aperÃ§u intÃ©grÃ© accepte les PDF, PNG, JPEG, GIF et WEBP; les autres formats doivent Ãªtre tÃ©lÃ©chargÃ©s.

La protection `x-api-key` gÃ©nÃ©rale est dÃ©sactivÃ©e par dÃ©faut. Pour la route `GET /terrains/commune/:communeId`, `API_KEYS_SERVICETERRAIN` est facultative : si une ou plusieurs clÃ©s (au moins 32 caractÃ¨res) sont configurÃ©es, l'appelant doit envoyer une valeur correspondante dans `x-api-key`; si aucune clÃ© n'est configurÃ©e, la route accepte l'appel sans clÃ©. `servicealignement` envoie `TERRAIN_SERVICE_API_KEY` lorsqu'elle est dÃ©finie. Plusieurs clÃ©s sÃ©parÃ©es par des virgules sont permises pour leur rotation.

La route `GET /terrain/commune/:communeId/:id_user` est destinÃ©e au frontend SIG-Urbain Commune. Elle exige le Bearer de la session, vÃ©rifie le profil avec `AUTH_PROFILE_URL`, puis compare `id_user` et `communeId` aux valeurs du profil. Elle ne demande pas de clÃ© interservice au navigateur. Configurer `AUTH_PROFILE_URL` dans lâ€™environnement de `serviceterrain`.

```http
GET /serviceterrain/terrain/commune/524448990000/{id_user}?limit=100&page=1
Authorization: Bearer <JWT>
```

Exemple d'appel interservice, effectuÃ© par `servicealignement` aprÃ¨s vÃ©rification du profil courant :

```http
GET /serviceterrain/terrains/commune/524448990000?page=1&limit=100
x-api-key: <clÃ© interservice>
Accept: application/json
```

### En-tÃªtes et CORS

| En-tÃªte | RÃ´le |
|---|---|
| `Content-Type: application/json` | Obligatoire sur `POST` / `PATCH` |
| `X-Request-Id: <id>` | Optionnel en entrÃ©e (8â€“128 caractÃ¨res `[A-Za-z0-9._:-]`), sinon UUID v4 ; **toujours renvoyÃ©** en rÃ©ponse |
| `Accept: application/json` | RecommandÃ© |
| `Authorization: Bearer <JWT>` | Ã€ transmettre sur les routes utilisateur ; le service lit l'identitÃ© du jeton, sans `x-user-id` |
| `x-api-key: <clÃ©>` | Requis pour `GET /terrains/commune/:communeId` et pour les autres routes si `INTERSERVICE_API_KEY_ENABLED=true` |

CORS : `origin: true`, mÃ©thodes `GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS`, en-tÃªtes `Content-Type, Accept, Authorization, X-Requested-With, X-Api-Key`, `credentials: true`, prÃ©flight `OPTIONS` en `204` (max-age `600`).

> Ne pas envoyer `x-user-id` et ne pas inclure `id_user` dans le corps. La route communale frontend vÃ©rifie le Bearer via le profil; la route interservice `/terrains/commune/:communeId` utilise `x-api-key`.

---

## 2. Contrat de rÃ©ponse

### SuccÃ¨s â€” ressource unitaire

```json
{
  "status": "success",
  "data": {
    "id_terrain": 1,
    "id_user": "3233c1a4-9a99-4134-819d-9db2ad2bf3fd",
    "region_id": "524400000000",
    "district_id": "524490000000",
    "commune_id": "524490220000",
    "fokontany_id": "524490220001",
    "id_topo": "1A",
    "id_domaine": "1A",
    "status_terrain": "ACTIF",
    "designation_terrain": "Parcelle Ankeniheny",
    "localisation_adresse": "Ã€ proximitÃ© de la voie locale d'Ankeniheny, Ã  environ 100 m du carrefour de Tanjombato.",
    "type_terrain": "Urbain",
    "nature_terrain": "Terrain nu",
    "statut_foncier": "TitrÃ©",
    "usage_actuel": "Habitation",
    "region": "Analamanga",
    "district": "Antananarivo",
    "commune": "Antananarivo",
    "fokontany": "Ankeniheny",
    "fokontanys": [
      { "formatted_id": "524490220001", "name": "Ankeniheny" },
      { "formatted_id": "524490220002", "name": "Tanjombato" }
    ],
    "documents": [
      {
        "id_document": 1,
        "id_terrain": 1,
        "type_document": "plan_situation",
        "object_name": "terrains/user-1/1710000000000-uuid.pdf",
        "original_name": "plan-situation.pdf",
        "mime_type": "application/pdf",
        "size_bytes": "102400",
        "uploaded_by": "3233c1a4-9a99-4134-819d-9db2ad2bf3fd",
        "created_at": "2026-11-27T10:15:30Z"
      }
    ],
    "created_at": "2026-11-27T10:15:30Z",
    "updated_at": "2026-11-27T10:15:30Z"
  },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

**Points importants**

- Les six champs descriptifs (`designation_terrain`, `localisation_adresse`, `type_terrain`, `nature_terrain`, `statut_foncier`, `usage_actuel`) sont **optionnels et nullable** (`null` si non renseignÃ©s). PrÃ©voir un tiret `â€”` dans les tableaux.
- `id_user` identifie le propriÃ©taire du terrain. Il est **renseignÃ© automatiquement** Ã  la crÃ©ation Ã  partir du `user_id`/`sub` du JWT. Il ne doit **pas** Ãªtre envoyÃ© dans le corps de la requÃªte.
- `documents` est la liste des piÃ¨ces justificatives rattachÃ©es (`TerrainDocument`). Le dÃ©tail (`GET /terrains/:id_terrain`) et la rÃ©ponse de crÃ©ation lâ€™incluent ; les listes paginÃ©es ne le renvoient pas.
- `created_at` et `updated_at` sont exposÃ©s en JSON ; `size_bytes` dâ€™une piÃ¨ce est sÃ©rialisÃ© en chaÃ®ne (colonne `bigint`).
- Toutes les listes sont **scopÃ©es Ã  l'utilisateur connectÃ©** : `GET /terrains` ne renvoie que ses terrains. `GET /terrains/all` est l'exception backoffice : il renvoie les terrains de **tous** les utilisateurs, avec la mÃªme pagination et le mÃªme enrichissement. `GET /terrains/:id_terrain` reste lisible par identifiant (backoffice communal, services internes). `PATCH` et `DELETE` sont limitÃ©s au propriÃ©taire (sinon `404`), sauf `DELETE /terrains` (backoffice).
- `status_terrain` vaut `"ACTIF"` par dÃ©faut Ã  la crÃ©ation.
- Les cinq champs `region`, `district`, `commune`, `fokontany`, `fokontanys` ne sont **pas stockÃ©s** : ils sont enrichis Ã  partir du service Territoire Ã  chaque lecture (`GET` liste et dÃ©tail, et aprÃ¨s `POST`/`PATCH`).
- `region`, `district`, `commune`, `fokontany` sont des libellÃ©s (`string | null`). `fokontanys` est la liste des fokontany de la commune (tableau dâ€™objets `{ formatted_id, name, ... }`) : lâ€™utiliser pour alimenter un `<select>` sans appel supplÃ©mentaire.
- Si le service Territoire est momentanÃ©ment indisponible lors dâ€™un `GET`, la lecture Ã©choue en `502 BAD_GATEWAY` : prÃ©voir un Ã©tat Â« donnÃ©es partiellement indisponibles Â».

### SuccÃ¨s â€” collection paginÃ©e (`GET /terrains`)

```json
{
  "status": "success",
  "data": [ /* Terrain[] enrichis (voir ci-dessus) */ ],
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "pagination": {
      "total_items": 8,
      "item_count": 8,
      "items_per_page": 10,
      "total_pages": 1,
      "current_page": 1,
      "has_next_page": false,
      "has_previous_page": false
    },
    "filters_applied": { "search": "Ankeniheny" },
    "sort_applied": ["id_terrain"]
  },
  "links": {
    "self": "http://localhost:3004/serviceterrain/terrains?sortBy=id_terrain&sortOrder=ASC&limit=10&page=1",
    "first": "http://localhost:3004/serviceterrain/terrains?sortBy=id_terrain&sortOrder=ASC&limit=10&page=1",
    "prev": null,
    "next": null,
    "last": "http://localhost:3004/serviceterrain/terrains?sortBy=id_terrain&sortOrder=ASC&limit=10&page=1",
    "nextpage": null,
    "previouspage": null,
    "limit": 10,
    "totalpage": 1
  }
}
```

**Champs de `meta.pagination`**

| Champ | Type | Signification |
|---|---|---|
| `total_items` | number | Nombre total de terrains correspondant Ã  la recherche |
| `item_count` | number | Nombre dâ€™Ã©lÃ©ments dans `data` pour cette page |
| `items_per_page` | number | Taille de page effective |
| `total_pages` | number | `ceil(total_items / items_per_page)`, `0` si vide |
| `current_page` | number | Page courante (1-based) |
| `has_next_page` | boolean | `current_page < total_pages` |
| `has_previous_page` | boolean | `current_page > 1` |

**Champs de `links`**

| Champ | Type | Signification |
|---|---|---|
| `self`, `first`, `last` | string | URL absolues de la page courante / premiÃ¨re / derniÃ¨re |
| `prev`, `next` | string \| null | URL de la page prÃ©cÃ©dente / suivante, `null` si absente |
| `nextpage` | number \| null | NumÃ©ro de la page suivante |
| `previouspage` | number \| null | NumÃ©ro de la page prÃ©cÃ©dente |
| `limit` | number | Taille de page effective |
| `totalpage` | number | Nombre total de pages (`0` si vide) |

Les URL sont reconstruites depuis `X-Forwarded-Proto` / `X-Forwarded-Host` si prÃ©sents, sinon depuis la requÃªte. Elles **conservent `search`, `sortBy`, `sortOrder`** et ne modifient que `page` / `limit`.

### Erreur

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Les donnÃ©es fournies sont invalides",
    "details": [
      { "field": "type_terrain", "issue": "type_terrain must be one of the following values: Urbain, Rural" }
    ]
  },
  "meta": {
    "timestamp": "2026-11-27T10:15:30Z",
    "request_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
  }
}
```

### RÃ¨gles garanties

- `status` (`success` | `error`) est **toujours** prÃ©sent ; une erreur nâ€™est **jamais** un `200`.
- Une liste vide reste un **200** avec `data: []`, `total_items: 0`, `total_pages: 0`, `prev`/`next`/`nextpage`/`previouspage` Ã  `null`.
- `meta.timestamp` : ISO 8601 UTC **sans millisecondes** (`YYYY-MM-DDTHH:mm:ssZ`).
- `meta.request_id` : repris de `X-Request-Id` si valide, sinon UUID v4 ; idem dans le header de rÃ©ponse.
- `error.details` est `[{ field, issue }]` (parfois vide). Aucune stack trace, requÃªte SQL ou donnÃ©e interne nâ€™est exposÃ©e, mÃªme en 500.
- Les clÃ©s racines `status` / `data` / `error` / `meta` sont stables ; les noms de champs mÃ©tier restent en `snake_case`.

---

## 3. Pagination, tri et recherche

Cinq paramÃ¨tres **plats**, tous optionnels â€” aucun filtre structurÃ© :

| ParamÃ¨tre | DÃ©faut | Description |
|---|---|---|
| `search` | â€” | OR `ILIKE %texte%` insensible Ã  la casse sur les 8 champs ci-dessous. Aucun joker Ã  fournir. |
| `sortBy` | `id_terrain` | **Un seul** champ de tri, obligatoirement dans la whitelist de tri. |
| `sortOrder` | `ASC` | `ASC` ou `DESC` (casse indiffÃ©rente). |
| `limit` | `10` | Ã‰lÃ©ments par page, plafonnÃ©s Ã  `100`. |
| `page` | `1` | Page 1-based. |

### Whitelists distinctes

**Tri (`sortBy`) â€” 14 champs :**

```text
id_terrain, region_id, district_id, commune_id, fokontany_id,
id_topo, id_domaine, status_terrain,
designation_terrain, localisation_adresse, type_terrain,
nature_terrain, statut_foncier, usage_actuel
```

**Recherche (`search`) â€” 8 champs :**

```text
id_terrain, designation_terrain, localisation_adresse, type_terrain,
nature_terrain, statut_foncier, usage_actuel, commune_id
```

> Les champs triables mais **non recherchables** (`region_id`, `district_id`, `fokontany_id`, `id_topo`, `id_domaine`, `status_terrain`) ne sont pas couverts par `search` : prÃ©voir un filtrage cÃ´tÃ© client si nÃ©cessaire. Les libellÃ©s enrichis (`region`, `commune`, etc.) ne sont pas triables ni recherchables non plus.

### Normalisation exacte

| Cas | Comportement |
|---|---|
| `limit=0`, `limit=-5`, `limit=abc` | Ramena Ã  `10` |
| `limit=500` | Ramena Ã  `100` (aucune erreur) |
| `page=0`, `page=-2`, `page=abc` | Ramena Ã  `1` |
| ParamÃ¨tre rÃ©pÃ©tÃ© | La **derniÃ¨re** valeur est utilisÃ©e |
| `sortOrder=desc` | AcceptÃ©, normalisÃ© en `DESC` |
| `sortOrder=UP` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortOrder"` |
| `sortBy=secret` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortBy"` |
| `search=` ou espaces seuls | Aucun filtre, `filters_applied = {}` |
| `search= Ankeniheny ` | Espaces supprimÃ©s ; recherche insensible Ã  la casse |

`skip = (page - 1) * limit`. Anciennes syntaxes `filter[...]`, `search[champ]`, `search[champ][op]`, `sort=-a,b` : **plus interprÃ©tÃ©es**.

### Exemples

```text
GET /serviceterrain/terrains?search=ankeniheny
GET /serviceterrain/terrains?search=Ankeniheny&sortBy=designation_terrain&sortOrder=DESC&page=2&limit=50
GET /serviceterrain/terrains?sortBy=statut_foncier&sortOrder=ASC
```

```ts
const params = new URLSearchParams({
  search: 'Ankeniheny',
  sortBy: 'designation_terrain',
  sortOrder: 'DESC',
  page: '1',
  limit: '10',
});

const response = await fetch(`${BASE}/terrains?${params}`);
```

`URLSearchParams` encode automatiquement espaces et accents. `%` et `_` sont des jokers SQL : Ã©chappez-les cÃ´tÃ© client pour une correspondance littÃ©rale.

### MÃ©tadonnÃ©es de retour

- `meta.filters_applied` : `{"search":"ankeniheny"}` si un terme est fourni, sinon `{}`.
- `meta.sort_applied` : `["id_terrain"]` ou `["-designation_terrain"]` pour un tri `DESC`.
- `links` : conserve `search`, `sortBy`, `sortOrder` et ne modifie que `page` / `limit` ; fournit aussi `nextpage`, `previouspage`, `limit`, `totalpage` (voir Â§2).

---

## 4. Endpoints en dÃ©tail

### `GET /terrains` â€” liste paginÃ©e

Aucun paramÃ¨tre requis. Voir Â§2 et Â§3. Chaque Ã©lÃ©ment est enrichi via le service Territoire (les rÃ©ponses commune sont mises en cache 10 minutes cÃ´tÃ© serveur ; les erreurs ne sont pas mises en cache).

```bash
curl "http://localhost:3004/serviceterrain/terrains?search=Ankeniheny&sortBy=designation_terrain&sortOrder=DESC&limit=10&page=1" \
  -H 'X-Request-Id: front-abc123'
```

### `GET /terrains/all` â€” liste paginÃ©e backoffice

MÃªme contrat, mÃªmes paramÃ¨tres de pagination/tri/recherche et mÃªme enrichissement que `GET /terrains`, mais **sans filtre `id_user`** : renvoie les terrains de tous les utilisateurs. Les liens `links` pointent vers `/terrains/all`.

```bash
curl "http://localhost:3004/serviceterrain/terrains/all?sortBy=id_terrain&sortOrder=ASC&limit=20&page=1" \
  -H 'X-Request-Id: backoffice-abc123'
```

### `POST /terrains` â€” crÃ©ation

#### Champs requis

| Champ | Type JSON | Validation | Exemple | RÃ´le |
|---|---|---|---|---|
| `region_id` | string | `IsString`, `IsNotEmpty` | `"524400000000"` | Doit correspondre Ã  la rÃ©gion de la commune |
| `district_id` | string | `IsString`, `IsNotEmpty` | `"524490000000"` | Doit correspondre au district de la commune |
| `commune_id` | string | `IsString`, `IsNotEmpty` | `"524490220000"` | Doit exister dans le service Territoire |
| `fokontany_id` | string | `IsString`, `IsNotEmpty` | `"524490220001"` | Doit appartenir Ã  la commune (obligatoire Ã  lâ€™Ã©criture) |
| `id_topo` | string | `IsString`, `IsNotEmpty` | `"1A"` | Doit exister dans le service Topographie |
| `id_domaine` | string | `IsString`, `IsNotEmpty` | `"1A"` | Doit exister dans le service Domaine |

> Bien que `fokontany_id` soit nullable en base (`null` possible sur des donnÃ©es historiques), il est **requis** dans le DTO de crÃ©ation : le champ doit Ãªtre envoyÃ©.
> Les valeurs de type chaÃ®ne doivent Ãªtre envoyÃ©es comme chaÃ®nes JSON (`"designation_terrain": "Parcelle A"`). Ne pas envoyer `{}` ni les exemples littÃ©raux `"string"` ; omettre les champs optionnels non renseignÃ©s.

#### Champs optionnels

| Champ | Type JSON | Valeurs / exemple | Validation |
|---|---|---|---|
| `status_terrain` | string | `"ACTIF"` par dÃ©faut | `IsString`, `IsOptional` |
| `designation_terrain` | string | `"Parcelle Ankeniheny"` | `IsString`, `IsOptional` |
| `localisation_adresse` | string | `"Ã€ proximitÃ© de la voie localeâ€¦"` | `IsString`, `IsOptional` |
| `type_terrain` | enum | **`Urbain`** ou **`Rural`** | `IsIn(['Urbain','Rural'])` |
| `nature_terrain` | enum | **`Terrain nu`** ou **`BÃ¢ti`** | `IsIn(['Terrain nu','BÃ¢ti'])` |
| `statut_foncier` | enum | **`TitrÃ©`**, **`cadastrÃ©`**, **`certifiÃ©`**, **`non titrÃ©`** | `IsIn([...])` |
| `usage_actuel` | string | `Habitation`, `agriculture`, `commerce`, `industrie`, etc. | `IsString`, `IsOptional` : **texte libre**, la liste Swagger est indicative et non bloquante |
| `documents` | tableau dâ€™objets | Voir exemple ci-dessous | Documents dÃ©jÃ  tÃ©lÃ©versÃ©s ; enregistrÃ©s dans la mÃªme transaction que le terrain |

> Respecter la **casse exacte** des trois enums bloquants (`Urbain`, `Terrain nu`, `TitrÃ©`, â€¦). Une valeur hors liste est rejetÃ©e en `400 VALIDATION_ERROR` avec le champ concernÃ© dans `details`. `usage_actuel`, lui, accepte nâ€™importe quelle chaÃ®ne.

`id_terrain` est gÃ©nÃ©rÃ© automatiquement par la base et ne doit pas Ãªtre envoyÃ©. Le pipe global applique `whitelist: true` + `forbidNonWhitelisted: true` : toute clÃ© inconnue (ex. `id_terrain` ou `region` au lieu de `region_id`) est rejetÃ©e.

Chaque Ã©lÃ©ment de `documents` doit contenir `type_document` (enum : `plan_situation`, `plan_parcellaire`, `titre_foncier`, `certificat_situation_juridique`, `pv_bornage`, `plan_topographique`, `photographie`, `autre`) et `object_name` (rÃ©fÃ©rence exacte renvoyÃ©e par `serviceupload`). `original_name`, `mime_type` et `size_bytes` sont optionnels. Le DTO NestJS accepte explicitement ce champ ; si la gateway rÃ©pond que `documents` est une propriÃ©tÃ© inconnue, lâ€™instance exÃ©cutÃ©e nâ€™est pas Ã  la version de ce contrat.

| Champ | Type | Obligatoire | Description |
|---|---|---|---|
| `type_document` | enum | oui | `plan_situation`, `plan_parcellaire`, `titre_foncier`, `certificat_situation_juridique`, `pv_bornage`, `plan_topographique`, `photographie`, `autre` |
| `object_name` | string | oui | RÃ©fÃ©rence `bucket/object` renvoyÃ©e par `serviceupload` |
| `original_name` | string | non | Nom d'origine du fichier |
| `mime_type` | string | non | Type MIME |
| `size_bytes` | number | non | Taille en octets (entier â‰¥ 0) |

La crÃ©ation est **transactionnelle** : le terrain et ses `documents` sont enregistrÃ©s ensemble, ou pas du tout. `uploaded_by` est renseignÃ© automatiquement avec l'utilisateur connectÃ©.

#### VÃ©rification des rÃ©fÃ©rences

Ã€ la crÃ©ation, le service vÃ©rifie **en parallÃ¨le** :

1. `GET {TERRITOIRE_URL}/communes/{commune_id}` â†’ la commune doit exister, sa rÃ©gion et son district doivent correspondre Ã  `region_id` / `district_id`, et `fokontany_id` doit figurer dans `fokotanys`.
2. `GET {TOPO_URL}/topos/{id_topo}` â†’ le topo doit exister.
3. `GET {DOMAINE_URL}/domaines/{id_domaine}` â†’ le domaine doit exister.

Avant la requÃªte, tÃ©lÃ©verser les binaires dans `serviceupload` et utiliser la valeur exacte `object_name` retournÃ©e. Les identifiants de rÃ©gion/commune/fokontany, `id_topo` et `id_domaine` doivent Ãªtre des rÃ©fÃ©rences rÃ©elles existant dans les services concernÃ©s.

```bash
curl -X POST https://gateway.tsirylab.com/serviceterrain/terrains \
  -H "Authorization: Bearer ${SIG-Urbain_JWT}" \
  -H 'Accept: application/json' \
  -H 'Content-Type: application/json' \
  -d '{
    "region_id": "524400000000",
    "district_id": "524490000000",
    "commune_id": "524490220000",
    "fokontany_id": "524490220001",
    "id_topo": "1A",
    "id_domaine": "1A",
    "designation_terrain": "Parcelle Ankeniheny",
    "localisation_adresse": "Ã€ proximitÃ© de la voie locale d'\''Ankeniheny, Ã  environ 100 m du carrefour de Tanjombato.",
    "type_terrain": "Urbain",
    "nature_terrain": "Terrain nu",
    "statut_foncier": "TitrÃ©",
    "usage_actuel": "Habitation",
    "documents": [
      {
        "type_document": "plan_situation",
        "object_name": "terrains/account-1/1710000000000-plan.pdf",
        "original_name": "plan-situation.pdf",
        "mime_type": "application/pdf",
        "size_bytes": 102400
      }
    ]
  }'
```

RÃ©ponse `201` : enveloppe avec `data` = terrain enrichi (cf. Â§2), avec `id_terrain` gÃ©nÃ©rÃ© automatiquement, propriÃ©taire attribuÃ© depuis lâ€™identitÃ© gateway, piÃ¨ces incluses. La crÃ©ation du terrain et de ses mÃ©tadonnÃ©es `documents` est transactionnelle ; tÃ©lÃ©versement binaire doit avoir rÃ©ussi auparavant.

`400 VALIDATION_ERROR` contenant `documents: property documents should not exist` signifie que lâ€™instance servie par le gateway nâ€™exÃ©cute pas la version du DTO documentÃ©e ici. RedÃ©ployer/reconstruire `serviceterrain` depuis cette version puis vÃ©rifier `POST /serviceterrain/docs-json` ou Swagger avant de rÃ©essayer. RÃ©ponses mÃ©tier possibles : `400 BAD_REQUEST` (incohÃ©rence rÃ©gion/district), `404 NOT_FOUND` (commune, fokontany, topo ou domaine inexistant), `502 BAD_GATEWAY` (service externe indisponible).

### `GET /terrains/:id_terrain` â€” dÃ©tail

`:id_terrain` est un **entier** auto-gÃ©nÃ©rÃ©, par exemple `/terrains/1`. RÃ©ponses : `200` (terrain enrichi), `400` (identifiant non entier), `404 NOT_FOUND`, `502 BAD_GATEWAY`.

### `PATCH /terrains/:id_terrain` â€” mise Ã  jour partielle

Le DTO de mise Ã  jour accepte les champs mÃ©tier modifiables de `POST`, chacun optionnel. `id_terrain` est gÃ©nÃ©rÃ© par la base et ne peut pas Ãªtre modifiÃ© ; lâ€™envoyer donne `400 VALIDATION_ERROR`.

Le service reconstruit la rÃ©fÃ©rence complÃ¨te en combinant les valeurs fournies et les valeurs existantes, puis **rejoue toutes les vÃ©rifications externes**. Modifier `commune_id` exige donc des `region_id` / `district_id` / `fokontany_id` cohÃ©rents avec la nouvelle commune.

```bash
curl -X PATCH http://localhost:3004/serviceterrain/terrains/1 \
  -H 'Content-Type: application/json' \
  -d '{"designation_terrain":"Nouvelle dÃ©signation","statut_foncier":"cadastrÃ©"}'
```

RÃ©ponses : `200` (terrain enrichi), `400 VALIDATION_ERROR`, `400 BAD_REQUEST`, `404 NOT_FOUND`, `502 BAD_GATEWAY`.

### `DELETE /terrains/:id_terrain` â€” suppression

```json
{
  "status": "success",
  "data": {
    "message": "Terrain supprimÃ© avec succÃ¨s",
    "id_terrain": 1
  },
  "meta": { "timestamp": "â€¦Z", "request_id": "â€¦" }
}
```

RÃ©ponses : `200`, `404 NOT_FOUND`. La suppression retire aussi les mÃ©tadonnÃ©es `terrain_document` du terrain et supprime les binaires correspondants dans `serviceupload` en **best-effort** (une indisponibilitÃ© du service upload nâ€™empÃªche pas la suppression en base).

### `DELETE /terrains` â€” suppression globale (backoffice)

Supprime **tous les terrains de la base**, sans filtre `id_user`. OpÃ©ration irrÃ©versible : Ã  rÃ©server au backoffice. Les lignes `terrain_document` sont supprimÃ©es et les binaires correspondants sont retirÃ©s de `serviceupload` en **best-effort**.

```json
{
  "status": "success",
  "data": {
    "message": "Tous les terrains ont Ã©tÃ© supprimÃ©s avec succÃ¨s",
    "deleted": 8
  },
  "meta": { "timestamp": "â€¦Z", "request_id": "â€¦" }
}
```

`deleted` contient le nombre de lignes supprimÃ©es. RÃ©ponse `200`, mÃªme si la table est dÃ©jÃ  vide (`deleted: 0`).

### `GET /terrains/:id_terrain/documents` â€” lister les piÃ¨ces

Renvoie les `TerrainDocument` du terrain, triÃ©s par `created_at` dÃ©croissant. Le terrain doit appartenir Ã  lâ€™utilisateur connectÃ© (sinon `404`).

```json
{
  "status": "success",
  "data": [
    {
      "id_document": 1,
      "id_terrain": 1,
      "type_document": "plan_situation",
      "object_name": "terrains/user-1/1710000000000-uuid.pdf",
      "original_name": "plan-situation.pdf",
      "mime_type": "application/pdf",
      "size_bytes": "102400",
      "uploaded_by": "3233c1a4-9a99-4134-819d-9db2ad2bf3fd",
      "created_at": "2026-11-27T10:15:30Z"
    }
  ],
  "meta": { "timestamp": "â€¦Z", "request_id": "â€¦" }
}
```

> `size_bytes` est sÃ©rialisÃ© en **chaÃ®ne** (colonne `bigint`).

### `POST /terrains/:id_terrain/documents` â€” ajouter une piÃ¨ce

Corps = un `TerrainDocumentInput` (`type_document`, `object_name`, `original_name?`, `mime_type?`, `size_bytes?`). Le binaire doit dÃ©jÃ  Ãªtre prÃ©sent dans `serviceupload`. RÃ©ponses : `201` (piÃ¨ce crÃ©Ã©e), `400 VALIDATION_ERROR`, `404 NOT_FOUND` (terrain ou piÃ¨ce).

### `DELETE /terrains/:id_terrain/documents/:id_document` â€” supprimer une piÃ¨ce

Supprime la mÃ©tadonnÃ©e puis le binaire `object_name` dans `serviceupload` (best-effort). RÃ©ponses : `200`, `404 NOT_FOUND`. `:id_document` est un **entier**.

### `GET /terrains/:id_terrain/documents/:id_document/download` â€” tÃ©lÃ©charger

Proxy vers `serviceupload` avec contrÃ´le de propriÃ©tÃ© du terrain. RÃ©ponse binaire avec `Content-Type`, `Content-Length` et `Content-Disposition: attachment`. RÃ©ponses : `200`, `404 NOT_FOUND`, `502 BAD_GATEWAY` / `503 SERVICE_UNAVAILABLE`.

### `GET /terrains/:id_terrain/documents/:id_document/preview` â€” aperÃ§u

Comme le tÃ©lÃ©chargement, mais renvoie le binaire avec `Content-Disposition: inline` pour un affichage intÃ©grÃ©. Formats acceptÃ©s : PDF, PNG, JPEG, GIF, WEBP.

### `GET /health`

```json
{
  "status": "success",
  "data": { "status": "ok" },
  "meta": { "timestamp": "â€¦Z", "request_id": "â€¦" }
}
```

> Le health check passe Ã©galement par lâ€™enveloppe standard : lire `data.status`, pas la racine.

---

## 5. Codes dâ€™erreur

| HTTP | `error.code` | Cas typique |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Champ requis manquant, enum invalide (`type_terrain: "Sous-sol"`), clÃ© inconnue dans le corps |
| 400 | `BAD_REQUEST` | La commune nâ€™appartient pas Ã  la rÃ©gion/district fournis |
| 400 | `INVALID_QUERY_PARAM` | `?sortBy=secret` ou `?sortOrder=UP` |
| 401 | `UNAUTHORIZED` | Refus dâ€™accÃ¨s (gateway) |
| 403 | `FORBIDDEN` | AccÃ¨s interdit (gateway) |
| 404 | `NOT_FOUND` | Terrain, commune, fokontany, topo ou domaine introuvable |
| 404 | `ENTITY_NOT_FOUND` | EntitÃ© introuvable via TypeORM |
| 405 | `METHOD_NOT_ALLOWED` | MÃ©thode HTTP non supportÃ©e |
| 409 | `CONFLICT_ERROR` | Violation dâ€™unicitÃ© PostgreSQL (`23505`) |
| 413 | `PAYLOAD_TOO_LARGE` | Corps trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` incorrect |
| 422 | `UNPROCESSABLE_ENTITY` | Corps incomprÃ©hensible |
| 429 | `TOO_MANY_REQUESTS` | Limitation de dÃ©bit (gateway) |
| 500 | `INTERNAL_SERVER_ERROR` | Erreur interne (SQL jamais exposÃ©e) |
| 502 | `BAD_GATEWAY` | Service Territoire / Topographie / Domaine indisponible ou non configurÃ© |
| 503 | `SERVICE_UNAVAILABLE` | Service indisponible |
| 504 | `GATEWAY_TIMEOUT` | Timeout gateway |

**Conseils UI**

- PrÃ©-remplir `region_id` et `district_id` Ã  partir de la commune sÃ©lectionnÃ©e (fournis par le service Territoire) pour Ã©viter les `400 BAD_REQUEST` de cohÃ©rence.
- Alimenter le `<select>` de fokontany avec `fokontanys` renvoyÃ© par le service (dÃ©tail dâ€™un terrain) ou avec lâ€™endpoint Territoire Ã©quivalent.
- Afficher un Ã©tat dÃ©diÃ© Â« service de rÃ©fÃ©rence indisponible Â» sur `502` ; un `404` sur une rÃ©fÃ©rence doit inviter Ã  rafraÃ®chir la liste de sÃ©lection.

---

## 6. Types TypeScript (Ã  copier)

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

export const TYPE_TERRAIN = ['Urbain', 'Rural'] as const;
export const NATURE_TERRAIN = ['Terrain nu', 'BÃ¢ti'] as const;
export const STATUT_FONCIER = ['TitrÃ©', 'cadastrÃ©', 'certifiÃ©', 'non titrÃ©'] as const;

export type TypeTerrain = (typeof TYPE_TERRAIN)[number];
export type NatureTerrain = (typeof NATURE_TERRAIN)[number];
export type StatutFoncier = (typeof STATUT_FONCIER)[number];

export interface TerritoryItem {
  formatted_id: string;
  name?: string;
  [key: string]: unknown;
}

export interface Terrain {
  id_terrain: number;
  id_user: string | null;
  region_id: string;
  district_id: string;
  commune_id: string;
  fokontany_id: string | null;
  id_topo: string;
  id_domaine: string;
  status_terrain: string;
  designation_terrain: string | null;
  localisation_adresse: string | null;
  type_terrain: TypeTerrain | null;
  nature_terrain: NatureTerrain | null;
  statut_foncier: StatutFoncier | null;
  usage_actuel: string | null;
  // Champs enrichis (non stockÃ©s, calculÃ©s depuis le service Territoire)
  region: string | null;
  district: string | null;
  commune: string | null;
  fokontany: string | null;
  fokontanys: TerritoryItem[];
}

export type CreateTerrainDto = Pick<
  Terrain,
  | 'region_id'
  | 'district_id'
  | 'commune_id'
  | 'fokontany_id'
  | 'id_topo'
  | 'id_domaine'
> &
  Partial<
    Pick<
      Terrain,
      | 'status_terrain'
      | 'designation_terrain'
      | 'localisation_adresse'
      | 'type_terrain'
      | 'nature_terrain'
      | 'statut_foncier'
      | 'usage_actuel'
    >
  >;

export type UpdateTerrainDto = Partial<CreateTerrainDto>;

export const TERRAIN_SORT_FIELDS = [
  'id_terrain', 'region_id', 'district_id', 'commune_id', 'fokontany_id',
  'id_topo', 'id_domaine', 'status_terrain', 'designation_terrain',
  'localisation_adresse', 'type_terrain', 'nature_terrain',
  'statut_foncier', 'usage_actuel',
] as const;
export const TERRAIN_SEARCH_FIELDS = [
  'id_terrain', 'designation_terrain', 'localisation_adresse', 'type_terrain',
  'nature_terrain', 'statut_foncier', 'usage_actuel', 'commune_id',
] as const;
export type TerrainSortField = (typeof TERRAIN_SORT_FIELDS)[number];

export interface TerrainListParams {
  search?: string;
  sortBy?: TerrainSortField;
  sortOrder?: 'ASC' | 'DESC';
  limit?: number;
  page?: number;
}
```

---

## 7. Client `fetch` typÃ©

```ts
const BASE = 'http://localhost:3004/serviceterrain';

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

  /** Erreurs de formulaire indexÃ©es par champ. */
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

export function buildTerrainQuery(params: TerrainListParams = {}): URLSearchParams {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  query.set('sortBy', params.sortBy ?? 'id_terrain');
  query.set('sortOrder', params.sortOrder ?? 'ASC');
  query.set('limit', String(Math.min(params.limit ?? 10, 100)));
  query.set('page', String(params.page ?? 1));
  return query;
}

export const terrainApi = {
  list: (params: TerrainListParams = {}) =>
    fetch(`${BASE}/terrains?${buildTerrainQuery(params)}`).then(
      (r) => r.json() as Promise<ApiList<Terrain>>,
    ),
  get: (id: number) =>
    envelope<Terrain>(`/terrains/${id}`),
  create: (dto: CreateTerrainDto) =>
    envelope<Terrain>('/terrains', { method: 'POST', body: JSON.stringify(dto) }),
  update: (id: number, dto: UpdateTerrainDto) =>
    envelope<Terrain>(`/terrains/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  remove: (id: number) =>
    envelope<{ message: string; id_terrain: number }>(
      `/terrains/${id}`,
      { method: 'DELETE' },
    ),
};
```

### Hooks React Query

```tsx
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export function useTerrains(params: TerrainListParams) {
  return useQuery({
    queryKey: ['terrains', params],
    queryFn: () => terrainApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useTerrain(id: number | undefined) {
  return useQuery({
    queryKey: ['terrain', id],
    queryFn: () => terrainApi.get(id!),
    enabled: Boolean(id),
  });
}

export function useSaveTerrain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id?: number; dto: CreateTerrainDto | UpdateTerrainDto }) =>
      id === undefined
        ? terrainApi.create(dto as CreateTerrainDto)
        : terrainApi.update(id, dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['terrains'] });
    },
  });
}

export function useDeleteTerrain() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => terrainApi.remove(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['terrains'] }),
  });
}
```

### Composant de pagination

```tsx
const { data } = useTerrains({ search, sortBy, sortOrder, page, limit: 10 });
const pagination = data?.meta.pagination;
const links = data?.links;

<nav aria-label="Pagination">
  <button disabled={!links?.previouspage} onClick={() => setPage(links!.previouspage!)}>PrÃ©cÃ©dent</button>
  <span>Page {pagination?.current_page} / {pagination?.total_pages} ({pagination?.total_items} terrains)</span>
  <button disabled={!links?.nextpage} onClick={() => setPage(links!.nextpage!)}>Suivant</button>
</nav>
```

### Formulaire : erreurs de champ et services externes

```ts
try {
  await saveTerrain.mutateAsync({ dto: payload });
} catch (error) {
  if (error instanceof ApiError) {
    setFieldErrors(error.fieldErrors);
    if (error.httpStatus === 502) {
      setBanner('Service de rÃ©fÃ©rence indisponible, rÃ©essayez plus tard.');
    } else if (error.code === 'BAD_REQUEST') {
      setBanner('VÃ©rifiez la cohÃ©rence rÃ©gion / district / commune.');
    } else if (error.code === 'CONFLICT_ERROR') {
      setBanner('Un conflit de donnÃ©es empÃªche la crÃ©ation du terrain.');
    }
    journaliser(error.requestId);
  }
}
```

### Menu dÃ©roulant des fokontany

Le dÃ©tail dâ€™un terrain renvoie `fokontanys` : lâ€™utiliser pour prÃ©-remplir la liste sans appel supplÃ©mentaire au service Territoire.

```tsx
const { data: terrain } = useTerrain(id);
const fokontanys = terrain?.fokontanys ?? [];

<select value={form.fokontany_id} onChange={(e) => setFokontany(e.target.value)}>
  {fokontanys.map((item) => (
    <option key={item.formatted_id} value={item.formatted_id}>
      {item.name ?? item.formatted_id}
    </option>
  ))}
</select>
```

---

## 8. Checklist dâ€™intÃ©gration

- [ ] Lire les objets dans `data`, pas Ã  la racine ; tester `response.ok` / `status === 'success'`.
- [ ] Construire les 5 paramÃ¨tres avec `URLSearchParams` (`sortBy` + `sortOrder`, pas de `sort` composite).
- [ ] Utiliser `meta.pagination` pour lâ€™affichage et `links.nextpage` / `previouspage` pour la navigation.
- [ ] Afficher `â€”` pour les six champs descriptifs `null`.
- [ ] Respecter la casse des enums bloquants (`Urbain`, `Terrain nu`, `TitrÃ©`, â€¦) ; `usage_actuel` reste libre.
- [ ] PrÃ©-remplir rÃ©gion/district depuis la commune, et alimenter le `<select>` de fokontany via `fokontanys`.
- [ ] Ne pas envoyer `id_terrain` dans un `PATCH` (champ interdit) ni les champs enrichis (`region`, `district`, `commune`, `fokontany`, `fokontanys`) dans un corps.
- [ ] Mapper `error.details` sur les champs du formulaire ; traiter `502` et `BAD_REQUEST` sÃ©parÃ©ment.
- [ ] Utiliser lâ€™`id_terrain` numÃ©rique retournÃ© par lâ€™API dans les URL.
- [ ] Tracer `meta.request_id` (et le header `X-Request-Id`) dans les logs frontend.
- [ ] PrÃ©voir un Ã©tat Â« liste vide Â» distinct dâ€™un Ã©tat dâ€™erreur (200 + `data: []`).

