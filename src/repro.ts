import { Effect, Layer, Schema } from "effect";
import { AsyncResult, Atom, AtomRegistry, AtomRpc } from "effect/unstable/reactivity";
import { Rpc, RpcGroup } from "effect/unstable/rpc";

const Tag = "collision";
const Payload = Schema.Struct({
  left: Schema.Number,
  right: Schema.Number,
});

const Group = RpcGroup.make(
  Rpc.make(Tag, {
    payload: Payload,
    success: Payload,
  }),
);

const Client = AtomRpc.Service()("Client", {
  group: Group,
  protocol: Layer.empty,
  // Echo the payload so the wrong cached value is immediately visible.
  makeEffect: Effect.succeed(
    ((_tag: string, payload: Record<string, unknown>) => Effect.succeed(payload)) as never,
  ),
});

// These payloads are different, but they hash to the same AtomRpc query key.
const firstPayload = {
  left: 2,
  right: 5,
} as const;

const secondPayload = {
  left: 3,
  right: 4,
} as const;

const settleRegistry = () =>
  Effect.runPromise(
    Effect.gen(function*() {
      yield* Effect.yieldNow;
      yield* Effect.yieldNow;
      yield* Effect.yieldNow;
    }),
  );

const readSuccess = <A>(result: AsyncResult.AsyncResult<A, unknown>) => {
  if (!AsyncResult.isSuccess(result)) {
    throw new Error(`expected Success, got ${result._tag}`);
  }

  return result.value;
};

export interface ReproResult {
  readonly firstPayload: typeof firstPayload;
  readonly secondPayload: typeof secondPayload;
  readonly firstKey: string;
  readonly secondKey: string;
  readonly registrySerializableKeys: ReadonlyArray<string>;
  readonly firstValue: typeof firstPayload;
  readonly secondValue: typeof secondPayload | typeof firstPayload;
}

export const runRepro = async (): Promise<ReproResult> => {
  const firstQuery = Client.query(Tag, firstPayload);
  const secondQuery = Client.query(Tag, secondPayload);

  if (!Atom.isSerializable(firstQuery) || !Atom.isSerializable(secondQuery)) {
    throw new Error("expected both AtomRpc queries to be serializable");
  }

  const firstKey = firstQuery[Atom.SerializableTypeId].key;
  const secondKey = secondQuery[Atom.SerializableTypeId].key;
  const registry = AtomRegistry.make();

  // Mount the first query, then mount the colliding query into the same registry.
  const unmountFirst = registry.mount(firstQuery);
  await settleRegistry();

  const unmountSecond = registry.mount(secondQuery);
  await settleRegistry();

  try {
    const registrySerializableKeys = Array.from(registry.getNodes().keys()).filter(
      // The registry also stores two internal helper atoms with non-string keys.
      (key): key is string => typeof key === "string",
    );

    return {
      firstPayload,
      secondPayload,
      firstKey,
      secondKey,
      registrySerializableKeys,
      firstValue: readSuccess(registry.get(firstQuery)),
      secondValue: readSuccess(registry.get(secondQuery)),
    };
  } finally {
    unmountSecond();
    unmountFirst();
    registry.dispose();
  }
};

if (import.meta.main) {
  const result = await runRepro();
  console.log(JSON.stringify(result, null, 2));
}
