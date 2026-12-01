import { Option } from "effect";

const getItem = Option.liftThrowable((key: string) =>
  localStorage.getItem(key),
);

const setItem = Option.liftThrowable((key: string, value: string) =>
  localStorage.setItem(key, value),
);

const removeItem = Option.liftThrowable((key: string) =>
  localStorage.removeItem(key),
);

export const readStorage = (key: string): Option.Option<string> =>
  Option.flatMap(getItem(key), Option.fromNullishOr);

export const writeStorage = (key: string, value: Option.Option<string>) => {
  Option.match(value, {
    onNone: () => removeItem(key),
    onSome: (stored) => setItem(key, stored),
  });
};
