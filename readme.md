# effect-query-repro

Minimal reproduction of an `AtomRpc.query` serializable key collision in
`effect@4.0.0-beta.49`.

The whole setup is contained in the `src/repro.ts`
- RPC with payload structure `{ left: number, right: number }`
- a fake client that echoes the payload back
- two distinct payload instances : `{ left: 2, right: 5 }` and `{ left: 3, right: 4 }`
- one `AtomRegistry` that mounts both queries

## Runing the reproduction

```bash
pnpm install

# Prints the payloads, both serializable keys, the string keys present in the registry, and the resolved values
pnpm repro

# Runs a test that fails because of key collision
pnpm test
```

## Expected output

- `firstKey === secondKey`
- `registrySerializableKeys` contains a single string key
- `secondValue` equals `firstPayload` instead of `secondPayload`

## Why these collide (from my understanding of the v4 codebase)

`AtomRpc` currently builds the serializable key as:

```ts
`AtomRpc:${tag}:${Hash.hash(key)}`
```

All query options are identical, so only `payload.left` and `payload.right` differ.
Effect's structural object hash is xor-based, so these two pairs collide because:

```txt
Hash.hash(2) ^ Hash.hash(5) === Hash.hash(3) ^ Hash.hash(4)
```

That makes both queries land on the same serializable key, which causes the second
query to reuse the first query's cached registry entry.
