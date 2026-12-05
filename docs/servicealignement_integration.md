# Intégration frontend — Service Alignement

Ce document décrit les appels HTTP à utiliser depuis le frontend.

## URL de base

En local, l’API écoute sur le port `3001` et utilise le préfixe global `servicealignement` :

```text
http://localhost:3001/servicealignement
```

En production, MATAC appelle le gateway :

```text
https://gateway.tsirylab.com/servicealignement
```

Le gateway valide le JWT et injecte l’identité de compte sous `x-user-id`. Le navigateur ne doit ni fabriquer ni envoyer cet en-tête.

```http
Content-Type: application/json
Accept: application/json
```

Envoyer également `Authorization: Bearer <JWT>` sur les appels protégés en production.

La documentation Swagger est disponible à `/servicealignement/docs`.

## Format commun des réponses

Chaque réponse HTTP, y compris les erreurs, utilise l’enveloppe suivante :

```json
{
  "data": {},
  "status": "success",
  "message": "Request successful",
  "error": null,
  "timestamp": "2026-11-27T09:00:00.000Z"
}
```

En cas d’erreur, `data` vaut `null`, `status` vaut `error` et `error` contient le code HTTP et son libellé :

```json
{
  "data": null,
  "status": "error",
  "message": "Alignement avec l'ID 42 non trouvé",
  "error": {
    "code": 404,
    "label": "Alignement avec l'ID 42 non trouvé"
  },
  "timestamp": "2026-11-27T09:00:00.000Z"
}
```

Le code HTTP est aussi conservé dans la réponse HTTP. Pour une route paginée, les champs `data`, `total`, `page`, `limit` et `totalPages` sont dans `response.data`.

## Santé du service

L’endpoint de liveness confirme que le processus API répond :

```http
GET /servicealignement/health
```

L’endpoint de readiness vérifie également la connexion à PostgreSQL. Il renvoie `503` si la base de données n’est pas accessible :

```http
GET /servicealignement/ready
```

## Statuts d’alignement

Les valeurs proposées dans Swagger sont :

- `Reçus`
- `en attente`
- `traité`

Respecter l’orthographe et les accents lorsque le frontend envoie un statut.

## Pagination

Les endpoints de liste acceptent `page` et `limit`. Ils valent respectivement `1` et `10` par défaut. La taille maximale d’une page est `100`.

```http
GET /servicealignement/alignment?page=1&limit=10
```

Exemple de réponse paginée :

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

`response.data.data` contient les résultats de la page courante. `response.data.total` est le nombre total de résultats après application des filtres.

## Endpoints

### Lister les alignements

```http
GET /servicealignement/alignment?page=1&limit=10
```

Dans MATAC côté usager, utiliser la route qui applique le filtre depuis l’identité authentifiée :

```http
GET /servicealignement/alignment/mine?page=1&limit=10
Authorization: Bearer <JWT>
```

`GET /alignment` sans filtre renvoie tous les alignements : à réserver au backoffice et à protéger par la configuration du gateway. Le frontend usager ne doit pas calculer l’identité de compte à partir de `id_citizen`.

Filtrer par mandataire :

```http
GET /servicealignement/alignment?mandataire=CIT001&page=1&limit=10
```

### Lister par statut

```http
GET /servicealignement/alignment/status/Reçus?page=1&limit=10
```

Utiliser l’une des valeurs de statut indiquées ci-dessus.

### Lister les alignements d’une commune

```http
GET /servicealignement/alignment/commune/140104670000?status=Reçus&page=1&limit=10
```

`status` est facultatif. Le service recherche les terrains correspondant à la commune auprès du service terrain, puis renvoie les alignements associés. Si le frontend n’a pas besoin du filtre de statut, il peut l’omettre.

### Lire un alignement par ID

```http
GET /servicealignement/alignment/42
```

Retourne un objet `Alignment` enrichi de `documents` (tableau de pièces jointes), ou `404` si l’identifiant n’existe pas. Les données du terrain ne sont pas recopiées : utiliser `id_terrain` pour interroger `serviceterrain`.

### Lire un alignement par référence

```http
GET /servicealignement/alignment/by-reference/REF-20251014-001
```

Retourne un objet `Alignment`, ou `404` si la référence n’existe pas.

### Compter les alignements

```http
GET /servicealignement/alignment/total
GET /servicealignement/alignment/total/Reçus
```

Réponse :

```json
{ "total": 42 }
```

### Créer un alignement

```http
POST /servicealignement/alignment
Content-Type: application/json
```

Champs requis : `status_proprietaire`, `qualite_demandeur`, `nif` et `id_terrain`. Le backend déduit `id_mandataire` de l’identité authentifiée fournie par le gateway (`x-user-id`, sinon `user_id` ou `sub` du JWT) et compare cette même identité à `id_user` du terrain. Le client ne doit pas envoyer `id_mandataire` ; une valeur legacy dans le corps est ignorée. `id_citizen` est une identité différente et ne doit pas être utilisée comme identifiant de compte.

Les pièces jointes sont transmises dans `documents[]` (binaires **déjà téléversés** dans `serviceupload`). Elles sont obligatoires :
- `plan` et `certificat` pour toute demande ;
- `propriete` en plus lorsque le terrain est **titré** (`statut_foncier` renvoyé par `serviceterrain`).

Les champs `id_cert_sit_jur` et `id_plan_off` sont **dépréciés** (compatibilité temporaire) : ne plus les envoyer.

```json
{
  "status_proprietaire": "Propriétaire",
  "qualite_demandeur": "Demandeur principal",
  "nif": "12345678901",
  "id_terrain": "140104670000",
  "documents": [
    {
      "type_document": "plan",
      "object_name": "default/1710000000000-uuid.pdf",
      "original_name": "plan.pdf",
      "mime_type": "application/pdf",
      "size_bytes": 102400
    },
    {
      "type_document": "certificat",
      "object_name": "default/1710000000001-uuid.pdf",
      "original_name": "certificat.pdf",
      "mime_type": "application/pdf",
      "size_bytes": 204800
    },
    {
      "type_document": "propriete",
      "object_name": "default/1710000000002-uuid.pdf",
      "original_name": "titre.pdf",
      "mime_type": "application/pdf",
      "size_bytes": 51200
    }
  ],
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

`montant` est un nombre. Les valeurs des champs de nom et d’adresse sont des chaînes. `statut_alignement` accepte `Reçus`, `en attente` ou `traité`. Les types de pièces acceptés sont `propriete`, `plan`, `certificat` et `autre`.

La création est transactionnelle : l’alignement et ses `documents` sont enregistrés ensemble, ou pas du tout.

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
  throw new Error(error.message ?? 'Échec de la création');
}

const alignment = await response.json();
```

### Modifier un alignement

```http
PATCH /servicealignement/alignment/42
Content-Type: application/json
```

Envoyer uniquement les champs à modifier. Le corps suit les mêmes types que la création.

### Supprimer un alignement

```http
DELETE /servicealignement/alignment/42
```

Réponse en cas de succès :

```json
{ "message": "Alignement supprimé avec succès" }
```

### Pièces jointes d’un alignement

```http
GET    /servicealignement/alignment/42/documents
POST   /servicealignement/alignment/42/documents
DELETE /servicealignement/alignment/42/documents/7
GET    /servicealignement/alignment/42/documents/7/download
```

- `GET` renvoie la liste des `AlignmentDocument`.
- `POST` ajoute une pièce (`type_document`, `object_name`, `original_name?`, `mime_type?`, `size_bytes?`).
- `DELETE` supprime la pièce métier et le binaire dans `serviceupload` (best-effort).
- `download` renvoie le flux binaire via un proxy du service upload (`Content-Disposition: attachment`).

Le binaire reste géré par `serviceupload` : ces endpoints ne manipulent que les métadonnées et la référence `object_name`.

## Gestion des erreurs

- `400` : données invalides, terrain inexistant, pièces obligatoires manquantes.
- `403` : terrain appartenant à un autre mandataire.
- `404` : alignement, pièce ou référence introuvable.
- `502` / `503` : le service terrain, le service upload ou le stockage a répondu avec une erreur / est indisponible.

Les erreurs NestJS incluent généralement un champ `message`. Afficher ce message lorsque cela aide l’utilisateur à corriger sa saisie.
