# Vitest Cheat Sheet

A quick reference for writing and running tests in `server/`. The examples use made-up functions, not StreakLy code. The client has its own small suite; see section 11.

---

## 1. Files

- A test file ends in `.test.ts`, for example `validation.test.ts`.
- Put it **next to** the file it tests:

```
src/lib/
  validation.ts
  validation.test.ts
```

Vitest finds every `.test.ts` file on its own, so there's nothing to register.

---

## 2. Running tests

Run these inside `server/`.

| Command | What it does |
|---|---|
| `npm test` | Runs every test once, then stops (`vitest run`) |
| `npx vitest` | Watch mode: reruns tests every time you save |
| `npx vitest run validation` | Runs only files whose name contains `validation` |
| `npx vitest run -t "rejects"` | Runs only tests whose name contains `rejects` |

---

## 3. The shape of a test file

```ts
import { describe, test, expect } from "vitest";
import { double } from "./math";

describe("double", () => {
  test("doubles a positive number", () => {
    expect(double(4)).toBe(8);
  });

  test("doubles a negative number", () => {
    expect(double(-3)).toBe(-6);
  });
});
```

| Part | Meaning |
|---|---|
| `describe("double", ...)` | A **group**. The name is usually the function or route being tested. |
| `test("doubles a ...", ...)` | One **check**. The name says what the code should do. |
| `expect(actual).toBe(expected)` | The **assertion**: "this must equal that." |

The output reads like sentences:

```
✓ double > doubles a positive number
✓ double > doubles a negative number
```

`it(...)` is another name for `test(...)`. Pick one and stick to it.

---

## 4. Naming tests

Name the **behavior**, not the input.

| Weak | Better |
|---|---|
| `"test 1"` | `"doubles a positive number"` |
| `"   "` | `"rejects a name of only spaces"` |
| `"works"` | `"returns 404 for another user's subject"` |

If the name has "and" in it, it's probably two tests.

---

## 5. Common matchers (the part after `expect(...)`)

| Matcher | Passes when | Example |
|---|---|---|
| `.toBe(x)` | exactly equal (`===`); use it for strings, numbers, booleans, `null` | `expect(1 + 1).toBe(2)` |
| `.toEqual(x)` | same **contents**; use it for objects and arrays | `expect({ a: 1 }).toEqual({ a: 1 })` |
| `.toBeNull()` | is `null` | `expect(find("x")).toBeNull()` |
| `.toBeUndefined()` | is `undefined` | `expect(obj.missing).toBeUndefined()` |
| `.toBeTruthy()` / `.toBeFalsy()` | truthy / falsy in an `if` | `expect("hi").toBeTruthy()` |
| `.toContain(x)` | an array has the item, or a string has the text | `expect([1, 2]).toContain(2)` |
| `.toHaveLength(n)` | the array or string length is `n` | `expect([1, 2]).toHaveLength(2)` |
| `.toThrow()` | the function throws | `expect(() => explode()).toThrow()` |

Put `.not` before any matcher to flip it: `expect(x).not.toBe(0)`.

**`toBe` vs `toEqual`:** two objects with the same contents are still two different objects, so `toBe` fails and `toEqual` passes.

```ts
expect({ a: 1 }).toBe({ a: 1 });   // ✗ different objects
expect({ a: 1 }).toEqual({ a: 1 }); // ✓ same contents
```

---

## 6. Async tests (needed for API tests)

If the code returns a Promise, make the test `async` and `await` it:

```ts
test("loads a user", async () => {
  const user = await loadUser("abc");
  expect(user.name).toBe("Ana");
});
```

If you forget the `await`, the test can pass before the work is done.

---

## 7. Setup and cleanup hooks

These run code around your tests, for example to log in once or to delete test data afterward.

```ts
import { beforeAll, afterAll, beforeEach } from "vitest";

beforeAll(async () => {
  // runs once, before every test in this file
});

beforeEach(() => {
  // runs before each test
});

afterAll(async () => {
  // runs once, after every test in this file
});
```

---

## 8. Focusing and skipping

Useful while working, but remove them before you commit.

```ts
test.only("runs only this test", () => { ... });
test.skip("doesn't run this test for now", () => { ... });
test.todo("write this test later");
```

---

## 9. Reading a failure

```
✗ double > doubles a negative number

- Expected: -6
+ Received: 6

 ❯ src/lib/math.test.ts:9:24
```

- **Expected** is what the test wanted.
- **Received** is what the code actually returned.
- The last line is the file and line of the failing `expect`.

Read this before changing anything. Decide whether the **code** is wrong or the **test** is wrong.

---

## 10. The TDD loop

1. **Red:** write a test for the behavior you want. Run it and watch it **fail**.
2. **Green:** write the smallest code that makes it pass.
3. **Refactor:** clean up while the tests stay green.

If a new test passes right away, it may not be testing anything new.

---

## 11. Client tests

The client (`client/`) has its own Vitest suite, separate from the server's.

- Run `npm test` inside `client/`. It runs `vitest run` once and stops.
- It needs **no database, no `.env` and no network**. The tests call plain functions only (no components, no browser).
- The test files sit next to the code, as in section 1: `src/lib/sound/*.test.ts` (sound layers, saved settings, chime timing, save sound, Spotify links) and `src/components/today/tiers.test.ts` (streak milestones).
- The server's `--no-file-parallelism` flag is not needed here, because the files share nothing.
- Everything else in this sheet (matchers, naming, hooks, reading failures) applies the same way.
