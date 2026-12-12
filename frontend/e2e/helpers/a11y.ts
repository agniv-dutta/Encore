import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/**
 * Fail on serious or critical WCAG A/AA violations. Minor and moderate hits are
 * reported in the HTML report but do not block the journey.
 */
export async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  const details = blocking.flatMap((violation) =>
    violation.nodes.map(
      (node) =>
        `${violation.id}: ${violation.help} @ ${node.target.join(" ")}\n${node.failureSummary ?? ""}`,
    ),
  );
  expect(details, "serious accessibility violations").toEqual([]);
}
