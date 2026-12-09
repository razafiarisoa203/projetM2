# IntÃ©gration frontend â€” Service Alignement

Ce document dÃ©crit les appels HTTP Ã  utiliser depuis le frontend.

## URL de base

En local, lâ€™API Ã©coute sur le port `3001` et utilise le prÃ©fixe global `servicealignement` :

```text
http://localhost:3001/servicealignement
```

En production, SIG-Urbain appelle le gateway :

```text
https://gateway.tsirylab.com/servicealignement
```

Le gateway valide le JWT et injecte lâ€™identitÃ© de compte sous `x-user-id`. Le navigateur ne doit ni fabriquer ni envoyer cet en-tÃªte.

```http
Content-Type: application/json
Accept: application/json
```

Envoyer Ã©galement `Authorization: Bearer <JWT>` sur les appels protÃ©gÃ©s en production.

La documentation Swagger est disponible Ã  `/servicealignement/docs`.

## Format commun des rÃ©ponses

Chaque rÃ©ponse HTTP, y compris les erreurs, utilise lâ€™enveloppe suivante :

```json
{
  "data": {},
  "status": "success",
  "message": "Request successful",
  "error": null,
  "timestamp": "2026-11-27T09:00:00.000Z"
}
```

En cas dâ€™erreur, `data` vaut `null`, `status` vaut `error` et `error` contient le code HTTP et son libellÃ© :

```json
{
  "data": null,
  "status": "error",
  "message": "Alignement avec l'ID 42 non trouvÃ©",
  "error": {
    "code": 404,
    "label": "Alignement avec l'ID 42 non trouvÃ©"
  },
  "timestamp": "2026-11-27T09:00:00.000Z"
}
```

Le code HTTP est aussi conservÃ© dans la rÃ©ponse HTTP. Pour une route paginÃ©e, les champs `data`, `total`, `page`, `limit` et `totalPages` sont dans `response.data`.

## SantÃ© du service

Lâ€™endpoint de liveness confirme que le processus API rÃ©pond :

```http
GET /servicealignement/health
```

Lâ€™endpoint de readiness vÃ©rifie Ã©galement la connexion Ã  PostgreSQL. Il renvoie `503` si la base de donnÃ©es nâ€™est pas accessible :

```http
GET /servicealignement/ready
```

## Statuts dâ€™alignement

Les valeurs proposÃ©es dans Swagger sont :

- `ReÃ§us`
- `en attente`
- `traitÃ©`

Respecter lâ€™orthographe et les accents lorsque le frontend envoie un statut.

## Pagination

Les endpoints de liste acceptent `page` et `limit`. Ils valent respectivement `1` et `10` par dÃ©faut. La taille maximale dâ€™une page est `100`.

```http
GET /servicealignement/alignment?page=1&limit=10
```

Exemple de rÃ©ponse paginÃ©e :

```json
{
  "data": {
    "data": [],
    "total": 0,
    "page": 1,
    "limit": 10,
    "totalPages": 0
  },
  "status": "success",
  "message": "Request successful",
  "error": null,
  "timestamp": "2026-11-27T09:00:00.000Z"
}
```

`response.data.data` contient les rÃ©sultats de la page courante. `response.data.total` est le nombre total de rÃ©sultats aprÃ¨s application des filtres.

## Endpoints

### Lister les alignements

```http
GET /servicealignement/alignment?page=1&limit=10
```

Dans SIG-Urbain cÃ´tÃ© usager, utiliser la route qui applique le filtre depuis lâ€™identitÃ© authentifiÃ©e :

```http
GET /servicealignement/alignment/mine?page=1&limit=10
Authorization: Bearer <JWT>
```

`GET /alignment` sans filtre renvoie tous les alignements : Ã  rÃ©server au backoffice et Ã  protÃ©ger par la configuration du gateway. Le frontend usager ne doit pas calculer lâ€™identitÃ© de compte Ã  partir de `id_citizen`.

Filtrer par mandataire :

```http
GET /servicealignement/alignment?mandataire=CIT001&page=1&limit=10
```

### Lister par statut

```http
GET /servicealignement/alignment/status/ReÃ§us?page=1&limit=10
```

Utiliser lâ€™une des valeurs de statut indiquÃ©es ci-dessus.

### Lister les alignements dâ€™une commune

```http
GET /servicealignement/alignment/commune/140104670000?status=ReÃ§us&page=1&limit=10
GET /servicealignement/alignment/commune/140104670000/{user_id}?status=ReÃ§us&page=1&limit=10
```

`status` est facultatif. Le service recherche les terrains correspondant Ã  la commune auprÃ¨s du service terrain, puis renvoie les alignements associÃ©s. Si le frontend nâ€™a pas besoin du filtre de statut, il peut lâ€™omettre.

La variante avec `{user_id}` est celle utilisÃ©e par SIG-Urbain Commune : `user_id` doit Ãªtre la valeur renvoyÃ©e par `GET /serviceauth/auth/profile` et le backend la compare au profil correspondant au Bearer. Sans jeton valide, lâ€™API rÃ©pond `401`.

### Lire un alignement par ID

```http
GET /servicealignement/alignment/42
```

Retourne un objet `Alignment` enrichi de `documents` (tableau de piÃ¨ces jointes), ou `404` si lâ€™identifiant nâ€™existe pas. Les donnÃ©es du terrain ne sont pas recopiÃ©es : utiliser `id_terrain` pour interroger `serviceterrain`.

### Lire un alignement par rÃ©fÃ©rence

```http
GET /servicealignement/alignment/by-reference/REF-20251014-001
```

Retourne un objet `Alignment`, ou `404` si la rÃ©fÃ©rence nâ€™existe pas.

### Compter les alignements

```http
GET /servicealignement/alignment/total
GET /servicealignement/alignment/total/ReÃ§us
```

RÃ©ponse :

```json
{ "total": 42 }
```

### CrÃ©er un alignement

```http
POST /servicealignement/alignment
Content-Type: application/json
```

Champs requis : `status_proprietaire`, `qualite_demandeur`, `nif` et `id_terrain`. Le backend dÃ©duit `id_mandataire` de lâ€™identitÃ© authentifiÃ©e fournie par le gateway (`x-user-id`, sinon `user_id` ou `sub` du JWT) et compare cette mÃªme identitÃ© Ã  `id_user` du terrain. Le client ne doit pas envoyer `id_mandataire` ; une valeur legacy dans le corps est ignorÃ©e. `id_citizen` est une identitÃ© diffÃ©rente et ne doit pas Ãªtre utilisÃ©e comme identifiant de compte.

SIG-Urbain affiche les documents dÃ©jÃ  rattachÃ©s au terrain sÃ©lectionnÃ©, rÃ©cupÃ©rÃ©s depuis le dÃ©tail de `serviceterrain`. La soumission d'un alignement ne demande donc aucun nouveau tÃ©lÃ©versement et n'exige pas `documents[]`. Ce champ reste facultatif pour compatibilitÃ© avec les clients qui joignent encore des documents propres Ã  l'alignement.

Les champs `id_cert_sit_jur` et `id_plan_off` sont **dÃ©prÃ©ciÃ©s** (compatibilitÃ© temporaire) : ne plus les envoyer.

```json
{
  "status_proprietaire": "PropriÃ©taire",
  "qualite_demandeur": "Demandeur principal",
  "nif": "12345678901",
  "id_terrain": "1",
  "nom_demandaire": "Moana",
  "prenom_mandataire": "Faly",
  "cin_passeport_demandaire": "101251007007",
  "adresse_demandaire": "Mahasoabe",
  "fonction_demandaire": "Fonctionnaire",
  "nationalite_demandaire": "Malagasy",
  "age_demandaire": "23",
  "raison_social": "sociologue",
  "num_carte_stat": "123456789",
  "statut_alignement": "en attente",
  "referenceAlignement": "REF-20251014-001",
  "service_technique": "Service technique communal",
  "chef_service_technique": "Jean Dupont",
  "maire": "Marie Rakoto",
  "montant": 250000
}
```

`montant` est un nombre. Les valeurs des champs de nom et dâ€™adresse sont des chaÃ®nes. `statut_alignement` accepte `ReÃ§us`, `en attente` ou `traitÃ©`. `documents[]` peut Ãªtre omis ; s'il est fourni par un client legacy, les types acceptÃ©s sont `propriete`, `plan`, `certificat` et `autre`, et les fichiers doivent dÃ©jÃ  exister dans `serviceupload`.

La crÃ©ation est transactionnelle : lâ€™alignement et ses `documents` sont enregistrÃ©s ensemble, ou pas du tout.

Exemple avec `fetch` :

```ts
const response = await fetch(`${API_URL}/alignment`, {
  method: 'POST',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
  },
  body: JSON.stringify(payload),
});

if (!response.ok) {
  const error = await response.json();
  throw new Error(error.message ?? 'Ã‰chec de la crÃ©ation');
}

const alignment = await response.json();
```

### Modifier un alignement

```http
PATCH /servicealignement/alignment/42
Content-Type: application/json
```

Envoyer uniquement les champs Ã  modifier. Le corps suit les mÃªmes types que la crÃ©ation.

### Supprimer un alignement

```http
DELETE /servicealignement/alignment/42
```

RÃ©ponse en cas de succÃ¨s :

```json
{ "message": "Alignement supprimÃ© avec succÃ¨s" }
```

### PiÃ¨ces jointes dâ€™un alignement

```http
GET    /servicealignement/alignment/42/documents
POST   /servicealignement/alignment/42/documents
DELETE /servicealignement/alignment/42/documents/7
GET    /servicealignement/alignment/42/documents/7/download
```

- `GET` renvoie la liste des `AlignmentDocument`.
- `POST` ajoute une piÃ¨ce (`type_document`, `object_name`, `original_name?`, `mime_type?`, `size_bytes?`).
- `DELETE` supprime la piÃ¨ce mÃ©tier et le binaire dans `serviceupload` (best-effort).
- `download` renvoie le flux binaire via un proxy du service upload (`Content-Disposition: attachment`).

Le binaire reste gÃ©rÃ© par `serviceupload` : ces endpoints ne manipulent que les mÃ©tadonnÃ©es et la rÃ©fÃ©rence `object_name`.

## Gestion des erreurs

- `400` : donnÃ©es invalides ou terrain inexistant.
- `403` : terrain appartenant Ã  un autre mandataire.
- `404` : alignement, piÃ¨ce ou rÃ©fÃ©rence introuvable.
- `502` / `503` : le service terrain, le service upload ou le stockage a rÃ©pondu avec une erreur / est indisponible.

Les erreurs NestJS incluent gÃ©nÃ©ralement un champ `message`. Afficher ce message lorsque cela aide lâ€™utilisateur Ã  corriger sa saisie.

