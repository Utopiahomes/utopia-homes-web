import { expect, test } from "vitest";
import { thisYear } from "../apps/web/src/lib/this-year";

test("a typed copyright year is carried over to the year of the build, and a later one is kept", () => {
  expect(thisYear("© 2026 Utopia Homes", 2027)).toBe("© 2027 Utopia Homes");
  expect(thisYear("© 2026 Utopia Homes", 2026)).toBe("© 2026 Utopia Homes");
  expect(thisYear("© 2028 Utopia Homes", 2027)).toBe("© 2028 Utopia Homes");
  expect(thisYear("© 2019–2026 Utopia Homes", 2027)).toBe("© 2019–2027 Utopia Homes");
  expect(thisYear("©2019 - 2026", 2027)).toBe("©2019 - 2027");
  expect(thisYear("Utopia Homes, since 2019", 2027)).toBe("Utopia Homes, since 2019");
});
