# Guide d’intégration frontend — Service Terrain

Contrat d’API v1 : enveloppes **JSend** (`status` / `data` / `error` / `meta`) et pagination simple (`search`, `sortBy`, `sortOrder`, `limit`, `page`).

Ce document est **autonome** : URL, contrat de réponse, validation, références externes, pagination, endpoints, erreurs, types TypeScript, client `fetch`, hooks React Query et checklist.

---

## 1. Accès rapide

| Élément | Valeur |
|---|---|
| Base URL (développement) | `http://localhost:3004/serviceterrain` |
| Base URL (production) | `https://gateway.tsirylab.com/serviceterrain` |
| Swagger UI | `http://localhost:3004/serviceterrain/docs` |
| OpenAPI JSON | `http://localhost:3004/serviceterrain/docs-json` |
| Health check | `GET /serviceterrain/health` |
| Content-Type | `application/json; charset=utf-8` |
| Préfixe global | `/serviceterrain` (déjà inclus dans la base URL ci-dessus) |

Toutes les routes ci-dessous sont **relatives à la base URL**. Ne pas ajouter une seconde fois le préfixe.

### Résumé des endpoints

| Méthode | Route | Description | Succès |
|---|---|---|---|
| `GET` | `/terrains` | Liste paginée (terrains de l'utilisateur) | `200` |
| `GET` | `/terrains/all` | Liste paginée de tous les terrains (backoffice) | `200` |
| `GET` | `/terrains/commune/:communeId` | Liste paginée des terrains d'une commune (interservice) | `200` |
| `GET` | `/terrain/commune/:communeId/:id_user` | Liste paginée de la commune pour un profil authentifié | `200` |
| `POST` | `/terrains` | Créer un terrain | `201` |
| `GET` | `/terrains/:id_terrain` | Détail (`:id_terrain` entier) | `200` |
| `PATCH` | `/terrains/:id_terrain` | Mise à jour partielle | `200` |
| `DELETE` | `/terrains/:id_terrain` | Suppression | `200` |
| `GET` | `/terrains/:id_terrain/documents` | Lister les pièces | `200` |
| `POST` | `/terrains/:id_terrain/documents` | Ajouter une pièce | `201` |
| `DELETE` | `/terrains/:id_terrain/documents/:id_document` | Supprimer une pièce | `200` |
| `GET` | `/terrains/:id_terrain/documents/:id_document/download` | Télécharger une pièce | `200` |
| `GET` | `/terrains/:id_terrain/documents/:id_document/preview` | Aperçu protégé d’une pièce | `200` |
| `DELETE` | `/terrains` | Supprimer tous les terrains (backoffice) | `200` |
| `GET` | `/health` | Health check | `200` |

### Dépendances externes

Le service valide les références à la création et à la mise à jour. Côté frontend, prévoir les écrans de sélection correspondants :

| Dépendance | URL configurée (dev) | Utilisation |
|---|---|---|
| Service Territoire | `https://gateway.tsirylab.com/serviceterritoire-v2` | Commune, région, district, fokontany ; fournit aussi les libellés affichés dans les réponses |
| Service Topographie | `http://localhost:3003/servicetopographie` | Vérifie `id_topo` via `GET /topos/:id` |
| Service Domaine | `http://localhost:3002/servicedomaine` | Vérifie `id_domaine` via `GET /domaines/:id` |
| Service Upload | `UPLOAD_URL` (ex. `http://localhost:5012/serviceupload` en local) | Stocke et sert les binaires des pièces |

Si une URL d’un service externe nécessaire aux références de terrain n’est pas configurée ou si ce service est injoignable, le terrain renvoie `502 BAD_GATEWAY`.

`UPLOAD_URL` doit être configurée dans l’environnement de `serviceterrain` et pointer vers une adresse **joignable depuis le processus/container terrain**, terminant par `/serviceupload`. En réseau Docker, utiliser le nom DNS du service (ex. `http://serviceupload:5012/serviceupload`), pas `localhost` sauf si les deux services partagent réellement le même hôte réseau. Si cette variable manque, le téléchargement/aperçu renvoie `503 SERVICE_UNAVAILABLE`; si le service upload ne répond pas, l’erreur est journalisée et remontée comme `503` ou `502` selon le cas. L’aperçu intégré accepte les PDF, PNG, JPEG, GIF et WEBP; les autres formats doivent être téléchargés.

La protection `x-api-key` générale est désactivée par défaut. Pour la route `GET /terrains/commune/:communeId`, `API_KEYS_SERVICETERRAIN` est facultative : si une ou plusieurs clés (au moins 32 caractères) sont configurées, l'appelant doit envoyer une valeur correspondante dans `x-api-key`; si aucune clé n'est configurée, la route accepte l'appel sans clé. `servicealignement` envoie `TERRAIN_SERVICE_API_KEY` lorsqu'elle est définie. Plusieurs clés séparées par des virgules sont permises pour leur rotation.

La route `GET /terrain/commune/:communeId/:id_user` est destinée au frontend MATAC Commune. Elle exige le Bearer de la session, vérifie le profil avec `AUTH_PROFILE_URL`, puis compare `id_user` et `communeId` aux valeurs du profil. Elle ne demande pas de clé interservice au navigateur. Configurer `AUTH_PROFILE_URL` dans l’environnement de `serviceterrain`.

```http
GET /serviceterrain/terrain/commune/524448990000/{id_user}?limit=100&page=1
Authorization: Bearer <JWT>
```

Exemple d'appel interservice, effectué par `servicealignement` après vérification du profil courant :

```http
GET /serviceterrain/terrains/commune/524448990000?page=1&limit=100
x-api-key: <clé interservice>
Accept: application/json
```

### En-têtes et CORS

| En-tête | Rôle |
|---|---|
| `Content-Type: application/json` | Obligatoire sur `POST` / `PATCH` |
| `X-Request-Id: <id>` | Optionnel en entrée (8–128 caractères `[A-Za-z0-9._:-]`), sinon UUID v4 ; **toujours renvoyé** en réponse |
| `Accept: application/json` | Recommandé |
| `Authorization: Bearer <JWT>` | À transmettre sur les routes utilisateur ; le service lit l'identité du jeton, sans `x-user-id` |
| `x-api-key: <clé>` | Requis pour `GET /terrains/commune/:communeId` et pour les autres routes si `INTERSERVICE_API_KEY_ENABLED=true` |

CORS : `origin: true`, méthodes `GET, HEAD, PUT, PATCH, POST, DELETE, OPTIONS`, en-têtes `Content-Type, Accept, Authorization, X-Requested-With, X-Api-Key`, `credentials: true`, préflight `OPTIONS` en `204` (max-age `600`).

> Ne pas envoyer `x-user-id` et ne pas inclure `id_user` dans le corps. La route communale frontend vérifie le Bearer via le profil; la route interservice `/terrains/commune/:communeId` utilise `x-api-key`.

---

## 2. Contrat de réponse

### Succès — ressource unitaire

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
    "localisation_adresse": "À proximité de la voie locale d'Ankeniheny, à environ 100 m du carrefour de Tanjombato.",
    "type_terrain": "Urbain",
    "nature_terrain": "Terrain nu",
    "statut_foncier": "Titré",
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

- Les six champs descriptifs (`designation_terrain`, `localisation_adresse`, `type_terrain`, `nature_terrain`, `statut_foncier`, `usage_actuel`) sont **optionnels et nullable** (`null` si non renseignés). Prévoir un tiret `—` dans les tableaux.
- `id_user` identifie le propriétaire du terrain. Il est **renseigné automatiquement** à la création à partir du `user_id`/`sub` du JWT. Il ne doit **pas** être envoyé dans le corps de la requête.
- `documents` est la liste des pièces justificatives rattachées (`TerrainDocument`). Le détail (`GET /terrains/:id_terrain`) et la réponse de création l’incluent ; les listes paginées ne le renvoient pas.
- `created_at` et `updated_at` sont exposés en JSON ; `size_bytes` d’une pièce est sérialisé en chaîne (colonne `bigint`).
- Toutes les listes sont **scopées à l'utilisateur connecté** : `GET /terrains` ne renvoie que ses terrains. `GET /terrains/all` est l'exception backoffice : il renvoie les terrains de **tous** les utilisateurs, avec la même pagination et le même enrichissement. `GET /terrains/:id_terrain` reste lisible par identifiant (backoffice communal, services internes). `PATCH` et `DELETE` sont limités au propriétaire (sinon `404`), sauf `DELETE /terrains` (backoffice).
- `status_terrain` vaut `"ACTIF"` par défaut à la création.
- Les cinq champs `region`, `district`, `commune`, `fokontany`, `fokontanys` ne sont **pas stockés** : ils sont enrichis à partir du service Territoire à chaque lecture (`GET` liste et détail, et après `POST`/`PATCH`).
- `region`, `district`, `commune`, `fokontany` sont des libellés (`string | null`). `fokontanys` est la liste des fokontany de la commune (tableau d’objets `{ formatted_id, name, ... }`) : l’utiliser pour alimenter un `<select>` sans appel supplémentaire.
- Si le service Territoire est momentanément indisponible lors d’un `GET`, la lecture échoue en `502 BAD_GATEWAY` : prévoir un état « données partiellement indisponibles ».

### Succès — collection paginée (`GET /terrains`)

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
| `total_items` | number | Nombre total de terrains correspondant à la recherche |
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
    "code": "VALIDATION_ERROR",
    "message": "Les données fournies sont invalides",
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

### Règles garanties

- `status` (`success` | `error`) est **toujours** présent ; une erreur n’est **jamais** un `200`.
- Une liste vide reste un **200** avec `data: []`, `total_items: 0`, `total_pages: 0`, `prev`/`next`/`nextpage`/`previouspage` à `null`.
- `meta.timestamp` : ISO 8601 UTC **sans millisecondes** (`YYYY-MM-DDTHH:mm:ssZ`).
- `meta.request_id` : repris de `X-Request-Id` si valide, sinon UUID v4 ; idem dans le header de réponse.
- `error.details` est `[{ field, issue }]` (parfois vide). Aucune stack trace, requête SQL ou donnée interne n’est exposée, même en 500.
- Les clés racines `status` / `data` / `error` / `meta` sont stables ; les noms de champs métier restent en `snake_case`.

---

## 3. Pagination, tri et recherche

Cinq paramètres **plats**, tous optionnels — aucun filtre structuré :

| Paramètre | Défaut | Description |
|---|---|---|
| `search` | — | OR `ILIKE %texte%` insensible à la casse sur les 8 champs ci-dessous. Aucun joker à fournir. |
| `sortBy` | `id_terrain` | **Un seul** champ de tri, obligatoirement dans la whitelist de tri. |
| `sortOrder` | `ASC` | `ASC` ou `DESC` (casse indifférente). |
| `limit` | `10` | Éléments par page, plafonnés à `100`. |
| `page` | `1` | Page 1-based. |

### Whitelists distinctes

**Tri (`sortBy`) — 14 champs :**

```text
id_terrain, region_id, district_id, commune_id, fokontany_id,
id_topo, id_domaine, status_terrain,
designation_terrain, localisation_adresse, type_terrain,
nature_terrain, statut_foncier, usage_actuel
```

**Recherche (`search`) — 8 champs :**

```text
id_terrain, designation_terrain, localisation_adresse, type_terrain,
nature_terrain, statut_foncier, usage_actuel, commune_id
```

> Les champs triables mais **non recherchables** (`region_id`, `district_id`, `fokontany_id`, `id_topo`, `id_domaine`, `status_terrain`) ne sont pas couverts par `search` : prévoir un filtrage côté client si nécessaire. Les libellés enrichis (`region`, `commune`, etc.) ne sont pas triables ni recherchables non plus.

### Normalisation exacte

| Cas | Comportement |
|---|---|
| `limit=0`, `limit=-5`, `limit=abc` | Ramena à `10` |
| `limit=500` | Ramena à `100` (aucune erreur) |
| `page=0`, `page=-2`, `page=abc` | Ramena à `1` |
| Paramètre répété | La **dernière** valeur est utilisée |
| `sortOrder=desc` | Accepté, normalisé en `DESC` |
| `sortOrder=UP` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortOrder"` |
| `sortBy=secret` | `400 INVALID_QUERY_PARAM`, `details[0].field = "sortBy"` |
| `search=` ou espaces seuls | Aucun filtre, `filters_applied = {}` |
| `search= Ankeniheny ` | Espaces supprimés ; recherche insensible à la casse |

`skip = (page - 1) * limit`. Anciennes syntaxes `filter[...]`, `search[champ]`, `search[champ][op]`, `sort=-a,b` : **plus interprétées**.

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

`URLSearchParams` encode automatiquement espaces et accents. `%` et `_` sont des jokers SQL : échappez-les côté client pour une correspondance littérale.

### Métadonnées de retour

- `meta.filters_applied` : `{"search":"ankeniheny"}` si un terme est fourni, sinon `{}`.
- `meta.sort_applied` : `["id_terrain"]` ou `["-designation_terrain"]` pour un tri `DESC`.
- `links` : conserve `search`, `sortBy`, `sortOrder` et ne modifie que `page` / `limit` ; fournit aussi `nextpage`, `previouspage`, `limit`, `totalpage` (voir §2).

---

## 4. Endpoints en détail

### `GET /terrains` — liste paginée

Aucun paramètre requis. Voir §2 et §3. Chaque élément est enrichi via le service Territoire (les réponses commune sont mises en cache 10 minutes côté serveur ; les erreurs ne sont pas mises en cache).

```bash
curl "http://localhost:3004/serviceterrain/terrains?search=Ankeniheny&sortBy=designation_terrain&sortOrder=DESC&limit=10&page=1" \
  -H 'X-Request-Id: front-abc123'
```

### `GET /terrains/all` — liste paginée backoffice

Même contrat, mêmes paramètres de pagination/tri/recherche et même enrichissement que `GET /terrains`, mais **sans filtre `id_user`** : renvoie les terrains de tous les utilisateurs. Les liens `links` pointent vers `/terrains/all`.

```bash
curl "http://localhost:3004/serviceterrain/terrains/all?sortBy=id_terrain&sortOrder=ASC&limit=20&page=1" \
  -H 'X-Request-Id: backoffice-abc123'
```

### `POST /terrains` — création

#### Champs requis

| Champ | Type JSON | Validation | Exemple | Rôle |
|---|---|---|---|---|
| `region_id` | string | `IsString`, `IsNotEmpty` | `"524400000000"` | Doit correspondre à la région de la commune |
| `district_id` | string | `IsString`, `IsNotEmpty` | `"524490000000"` | Doit correspondre au district de la commune |
| `commune_id` | string | `IsString`, `IsNotEmpty` | `"524490220000"` | Doit exister dans le service Territoire |
| `fokontany_id` | string | `IsString`, `IsNotEmpty` | `"524490220001"` | Doit appartenir à la commune (obligatoire à l’écriture) |
| `id_topo` | string | `IsString`, `IsNotEmpty` | `"1A"` | Doit exister dans le service Topographie |
| `id_domaine` | string | `IsString`, `IsNotEmpty` | `"1A"` | Doit exister dans le service Domaine |

> Bien que `fokontany_id` soit nullable en base (`null` possible sur des données historiques), il est **requis** dans le DTO de création : le champ doit être envoyé.
> Les valeurs de type chaîne doivent être envoyées comme chaînes JSON (`"designation_terrain": "Parcelle A"`). Ne pas envoyer `{}` ni les exemples littéraux `"string"` ; omettre les champs optionnels non renseignés.

#### Champs optionnels

| Champ | Type JSON | Valeurs / exemple | Validation |
|---|---|---|---|
| `status_terrain` | string | `"ACTIF"` par défaut | `IsString`, `IsOptional` |
| `designation_terrain` | string | `"Parcelle Ankeniheny"` | `IsString`, `IsOptional` |
| `localisation_adresse` | string | `"À proximité de la voie locale…"` | `IsString`, `IsOptional` |
| `type_terrain` | enum | **`Urbain`** ou **`Rural`** | `IsIn(['Urbain','Rural'])` |
| `nature_terrain` | enum | **`Terrain nu`** ou **`Bâti`** | `IsIn(['Terrain nu','Bâti'])` |
| `statut_foncier` | enum | **`Titré`**, **`cadastré`**, **`certifié`**, **`non titré`** | `IsIn([...])` |
| `usage_actuel` | string | `Habitation`, `agriculture`, `commerce`, `industrie`, etc. | `IsString`, `IsOptional` : **texte libre**, la liste Swagger est indicative et non bloquante |
| `documents` | tableau d’objets | Voir exemple ci-dessous | Documents déjà téléversés ; enregistrés dans la même transaction que le terrain |

> Respecter la **casse exacte** des trois enums bloquants (`Urbain`, `Terrain nu`, `Titré`, …). Une valeur hors liste est rejetée en `400 VALIDATION_ERROR` avec le champ concerné dans `details`. `usage_actuel`, lui, accepte n’importe quelle chaîne.

`id_terrain` est généré automatiquement par la base et ne doit pas être envoyé. Le pipe global applique `whitelist: true` + `forbidNonWhitelisted: true` : toute clé inconnue (ex. `id_terrain` ou `region` au lieu de `region_id`) est rejetée.

Chaque élément de `documents` doit contenir `type_document` (enum : `plan_situation`, `plan_parcellaire`, `titre_foncier`, `certificat_situation_juridique`, `pv_bornage`, `plan_topographique`, `photographie`, `autre`) et `object_name` (référence exacte renvoyée par `serviceupload`). `original_name`, `mime_type` et `size_bytes` sont optionnels. Le DTO NestJS accepte explicitement ce champ ; si la gateway répond que `documents` est une propriété inconnue, l’instance exécutée n’est pas à la version de ce contrat.

| Champ | Type | Obligatoire | Description |
|---|---|---|---|
| `type_document` | enum | oui | `plan_situation`, `plan_parcellaire`, `titre_foncier`, `certificat_situation_juridique`, `pv_bornage`, `plan_topographique`, `photographie`, `autre` |
| `object_name` | string | oui | Référence `bucket/object` renvoyée par `serviceupload` |
| `original_name` | string | non | Nom d'origine du fichier |
| `mime_type` | string | non | Type MIME |
| `size_bytes` | number | non | Taille en octets (entier ≥ 0) |

La création est **transactionnelle** : le terrain et ses `documents` sont enregistrés ensemble, ou pas du tout. `uploaded_by` est renseigné automatiquement avec l'utilisateur connecté.

#### Vérification des références

À la création, le service vérifie **en parallèle** :

1. `GET {TERRITOIRE_URL}/communes/{commune_id}` → la commune doit exister, sa région et son district doivent correspondre à `region_id` / `district_id`, et `fokontany_id` doit figurer dans `fokotanys`.
2. `GET {TOPO_URL}/topos/{id_topo}` → le topo doit exister.
3. `GET {DOMAINE_URL}/domaines/{id_domaine}` → le domaine doit exister.

Avant la requête, téléverser les binaires dans `serviceupload` et utiliser la valeur exacte `object_name` retournée. Les identifiants de région/commune/fokontany, `id_topo` et `id_domaine` doivent être des références réelles existant dans les services concernés.

```bash
curl -X POST https://gateway.tsirylab.com/serviceterrain/terrains \
  -H "Authorization: Bearer ${MATAC_JWT}" \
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
    "localisation_adresse": "À proximité de la voie locale d'\''Ankeniheny, à environ 100 m du carrefour de Tanjombato.",
    "type_terrain": "Urbain",
    "nature_terrain": "Terrain nu",
    "statut_foncier": "Titré",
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

Réponse `201` : enveloppe avec `data` = terrain enrichi (cf. §2), avec `id_terrain` généré automatiquement, propriétaire attribué depuis l’identité gateway, pièces incluses. La création du terrain et de ses métadonnées `documents` est transactionnelle ; téléversement binaire doit avoir réussi auparavant.

`400 VALIDATION_ERROR` contenant `documents: property documents should not exist` signifie que l’instance servie par le gateway n’exécute pas la version du DTO documentée ici. Redéployer/reconstruire `serviceterrain` depuis cette version puis vérifier `POST /serviceterrain/docs-json` ou Swagger avant de réessayer. Réponses métier possibles : `400 BAD_REQUEST` (incohérence région/district), `404 NOT_FOUND` (commune, fokontany, topo ou domaine inexistant), `502 BAD_GATEWAY` (service externe indisponible).

### `GET /terrains/:id_terrain` — détail

`:id_terrain` est un **entier** auto-généré, par exemple `/terrains/1`. Réponses : `200` (terrain enrichi), `400` (identifiant non entier), `404 NOT_FOUND`, `502 BAD_GATEWAY`.

### `PATCH /terrains/:id_terrain` — mise à jour partielle

Le DTO de mise à jour accepte les champs métier modifiables de `POST`, chacun optionnel. `id_terrain` est généré par la base et ne peut pas être modifié ; l’envoyer donne `400 VALIDATION_ERROR`.

Le service reconstruit la référence complète en combinant les valeurs fournies et les valeurs existantes, puis **rejoue toutes les vérifications externes**. Modifier `commune_id` exige donc des `region_id` / `district_id` / `fokontany_id` cohérents avec la nouvelle commune.

```bash
curl -X PATCH http://localhost:3004/serviceterrain/terrains/1 \
  -H 'Content-Type: application/json' \
  -d '{"designation_terrain":"Nouvelle désignation","statut_foncier":"cadastré"}'
```

Réponses : `200` (terrain enrichi), `400 VALIDATION_ERROR`, `400 BAD_REQUEST`, `404 NOT_FOUND`, `502 BAD_GATEWAY`.

### `DELETE /terrains/:id_terrain` — suppression

```json
{
  "status": "success",
  "data": {
    "message": "Terrain supprimé avec succès",
    "id_terrain": 1
  },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

Réponses : `200`, `404 NOT_FOUND`. La suppression retire aussi les métadonnées `terrain_document` du terrain et supprime les binaires correspondants dans `serviceupload` en **best-effort** (une indisponibilité du service upload n’empêche pas la suppression en base).

### `DELETE /terrains` — suppression globale (backoffice)

Supprime **tous les terrains de la base**, sans filtre `id_user`. Opération irréversible : à réserver au backoffice. Les lignes `terrain_document` sont supprimées et les binaires correspondants sont retirés de `serviceupload` en **best-effort**.

```json
{
  "status": "success",
  "data": {
    "message": "Tous les terrains ont été supprimés avec succès",
    "deleted": 8
  },
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

`deleted` contient le nombre de lignes supprimées. Réponse `200`, même si la table est déjà vide (`deleted: 0`).

### `GET /terrains/:id_terrain/documents` — lister les pièces

Renvoie les `TerrainDocument` du terrain, triés par `created_at` décroissant. Le terrain doit appartenir à l’utilisateur connecté (sinon `404`).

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
  "meta": { "timestamp": "…Z", "request_id": "…" }
}
```

> `size_bytes` est sérialisé en **chaîne** (colonne `bigint`).

### `POST /terrains/:id_terrain/documents` — ajouter une pièce

Corps = un `TerrainDocumentInput` (`type_document`, `object_name`, `original_name?`, `mime_type?`, `size_bytes?`). Le binaire doit déjà être présent dans `serviceupload`. Réponses : `201` (pièce créée), `400 VALIDATION_ERROR`, `404 NOT_FOUND` (terrain ou pièce).

### `DELETE /terrains/:id_terrain/documents/:id_document` — supprimer une pièce

Supprime la métadonnée puis le binaire `object_name` dans `serviceupload` (best-effort). Réponses : `200`, `404 NOT_FOUND`. `:id_document` est un **entier**.

### `GET /terrains/:id_terrain/documents/:id_document/download` — télécharger

Proxy vers `serviceupload` avec contrôle de propriété du terrain. Réponse binaire avec `Content-Type`, `Content-Length` et `Content-Disposition: attachment`. Réponses : `200`, `404 NOT_FOUND`, `502 BAD_GATEWAY` / `503 SERVICE_UNAVAILABLE`.

### `GET /terrains/:id_terrain/documents/:id_document/preview` — aperçu

Comme le téléchargement, mais renvoie le binaire avec `Content-Disposition: inline` pour un affichage intégré. Formats acceptés : PDF, PNG, JPEG, GIF, WEBP.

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
| 400 | `VALIDATION_ERROR` | Champ requis manquant, enum invalide (`type_terrain: "Sous-sol"`), clé inconnue dans le corps |
| 400 | `BAD_REQUEST` | La commune n’appartient pas à la région/district fournis |
| 400 | `INVALID_QUERY_PARAM` | `?sortBy=secret` ou `?sortOrder=UP` |
| 401 | `UNAUTHORIZED` | Refus d’accès (gateway) |
| 403 | `FORBIDDEN` | Accès interdit (gateway) |
| 404 | `NOT_FOUND` | Terrain, commune, fokontany, topo ou domaine introuvable |
| 404 | `ENTITY_NOT_FOUND` | Entité introuvable via TypeORM |
| 405 | `METHOD_NOT_ALLOWED` | Méthode HTTP non supportée |
| 409 | `CONFLICT_ERROR` | Violation d’unicité PostgreSQL (`23505`) |
| 413 | `PAYLOAD_TOO_LARGE` | Corps trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` incorrect |
| 422 | `UNPROCESSABLE_ENTITY` | Corps incompréhensible |
| 429 | `TOO_MANY_REQUESTS` | Limitation de débit (gateway) |
| 500 | `INTERNAL_SERVER_ERROR` | Erreur interne (SQL jamais exposée) |
| 502 | `BAD_GATEWAY` | Service Territoire / Topographie / Domaine indisponible ou non configuré |
| 503 | `SERVICE_UNAVAILABLE` | Service indisponible |
| 504 | `GATEWAY_TIMEOUT` | Timeout gateway |

**Conseils UI**

- Pré-remplir `region_id` et `district_id` à partir de la commune sélectionnée (fournis par le service Territoire) pour éviter les `400 BAD_REQUEST` de cohérence.
- Alimenter le `<select>` de fokontany avec `fokontanys` renvoyé par le service (détail d’un terrain) ou avec l’endpoint Territoire équivalent.
- Afficher un état dédié « service de référence indisponible » sur `502` ; un `404` sur une référence doit inviter à rafraîchir la liste de sélection.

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

export const TYPE_TERRAIN = ['Urbain', 'Rural'] as const;
export const NATURE_TERRAIN = ['Terrain nu', 'Bâti'] as const;
export const STATUT_FONCIER = ['Titré', 'cadastré', 'certifié', 'non titré'] as const;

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
  // Champs enrichis (non stockés, calculés depuis le service Territoire)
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

## 7. Client `fetch` typé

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

  /** Erreurs de formulaire indexées par champ. */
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
  <button disabled={!links?.previouspage} onClick={() => setPage(links!.previouspage!)}>Précédent</button>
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
      setBanner('Service de référence indisponible, réessayez plus tard.');
    } else if (error.code === 'BAD_REQUEST') {
      setBanner('Vérifiez la cohérence région / district / commune.');
    } else if (error.code === 'CONFLICT_ERROR') {
      setBanner('Un conflit de données empêche la création du terrain.');
    }
    journaliser(error.requestId);
  }
}
```

### Menu déroulant des fokontany

Le détail d’un terrain renvoie `fokontanys` : l’utiliser pour pré-remplir la liste sans appel supplémentaire au service Territoire.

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

## 8. Checklist d’intégration

- [ ] Lire les objets dans `data`, pas à la racine ; tester `response.ok` / `status === 'success'`.
- [ ] Construire les 5 paramètres avec `URLSearchParams` (`sortBy` + `sortOrder`, pas de `sort` composite).
- [ ] Utiliser `meta.pagination` pour l’affichage et `links.nextpage` / `previouspage` pour la navigation.
- [ ] Afficher `—` pour les six champs descriptifs `null`.
- [ ] Respecter la casse des enums bloquants (`Urbain`, `Terrain nu`, `Titré`, …) ; `usage_actuel` reste libre.
- [ ] Pré-remplir région/district depuis la commune, et alimenter le `<select>` de fokontany via `fokontanys`.
- [ ] Ne pas envoyer `id_terrain` dans un `PATCH` (champ interdit) ni les champs enrichis (`region`, `district`, `commune`, `fokontany`, `fokontanys`) dans un corps.
- [ ] Mapper `error.details` sur les champs du formulaire ; traiter `502` et `BAD_REQUEST` séparément.
- [ ] Utiliser l’`id_terrain` numérique retourné par l’API dans les URL.
- [ ] Tracer `meta.request_id` (et le header `X-Request-Id`) dans les logs frontend.
- [ ] Prévoir un état « liste vide » distinct d’un état d’erreur (200 + `data: []`).
