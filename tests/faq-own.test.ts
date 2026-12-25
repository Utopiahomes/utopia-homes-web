import { expect, test } from "vitest";
import { faqs, recordFaqs } from "@/content";
import own from "../apps/web/src/site-content/faq.json";

test("the owner's own questions are in the FAQ data after the ones written from the homes' records", () => {
  const stays = faqs.filter((faq) => faq.category === "stays").sort((a, b) => a.sortOrder - b.sortOrder);
  const fixed = recordFaqs.filter((faq) => faq.category === "stays");
  expect(stays.slice(0, fixed.length).map((faq) => faq.id)).toEqual(fixed.map((faq) => faq.id));
  expect(own.stays.map((row) => row.question)).toEqual(expect.arrayContaining(stays.slice(fixed.length).map((faq) => faq.question)));
  expect(new Set(faqs.map((faq) => faq.id)).size).toBe(faqs.length);
});
