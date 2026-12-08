# Fix signup failing with `Duplicate key violation... Index 'seahomeEmail_1'`

If Azure logstream shows errors like:

- `Duplicate key violation on the requested collection: Index 'seahomeEmail_1'`

This means the database is enforcing a **unique index** on `users.seahomeEmail`, and many documents are being inserted with **`seahomeEmail: null`** (or otherwise the index is treating missing values as duplicates). This blocks *all new registrations* even when the login email is brand new.

## Code changes (already applied)

- `src/models/user.model.ts`
  - Removed `default: null` for `seahomeEmail` so the field is **unset** unless explicitly assigned.
- `src/controllers/auth.controller.ts`
  - Duplicate-key errors now only show **“Email already exists”** when the duplicate index is actually the **email** index.

## Required database action (Cosmos / Mongo)

You must **drop and recreate** the `seahomeEmail` index so it behaves as intended.

### Option A: Drop index (recommended first step)

In Cosmos Data Explorer (Mongo API) or a Mongo shell:

1. Select database: `seahomenet`
2. Select collection: `users`
3. Drop index named `seahomeEmail_1`

### Option B: Recreate as a sparse unique index

Recreate the index so only users who actually have a `seahomeEmail` participate in uniqueness.

Example Mongo command:

```js
db.users.createIndex({ seahomeEmail: 1 }, { unique: true, sparse: true, name: "seahomeEmail_1" })
```

> Note: If Cosmos Mongo API behaves differently than standard Mongo for `sparse`, you may need to ensure documents **do not contain** `seahomeEmail: null` (next section).

## Cleanup existing data (important)

If existing users have `seahomeEmail: null`, they may have already polluted the index.

Unset the field for any null values:

```js
db.users.updateMany({ seahomeEmail: null }, { $unset: { seahomeEmail: "" } })
```

Then recreate the index.

## After fix

1. Redeploy backend
2. Confirm registration succeeds
3. Confirm “Email already exists” only appears for real email duplicates

