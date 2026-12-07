import assert from "node:assert/strict";
import { test } from "node:test";

import { docsExampleLinks, docsLinkProblem, signupAgentPrompt } from "../src/signup-agent.ts";

const refund = "https://docs.superdurable.io/examples/customer-refund/";
const orders = "https://docs.superdurable.io/examples/order-processing/";
const agent = "https://docs.superdurable.io/examples/order-support-agent/";
const billing = "https://docs.superdurable.io/examples/subscription-and-billing-lifecycle/";

test("the prompt lists the twelve Dex examples, each once", () => {
  assert.equal(docsExampleLinks.size, 12);
  for (const link of docsExampleLinks) {
    assert.equal(signupAgentPrompt.split(link).length, 2, link);
  }
});

test("a first draft links 2 or 3 listed examples", () => {
  assert.equal(docsLinkProblem(`Hi\n${refund}\n${orders}\n`, { requireExamples: true }), undefined);
  assert.equal(docsLinkProblem(`Hi\n${refund}\n${orders}\n${agent}`, { requireExamples: true }), undefined);
  assert.match(docsLinkProblem(`Hi\n${refund}`, { requireExamples: true }) ?? "", /links 1 Dex examples/);
  assert.match(docsLinkProblem(`${refund} ${orders} ${agent} ${billing}`, { requireExamples: true }) ?? "", /links 4 Dex examples/);
  assert.match(docsLinkProblem("Hi Ada", { requireExamples: true }) ?? "", /links 0 Dex examples/);
  // The same page twice counts once.
  assert.match(docsLinkProblem(`${refund} ${refund}`, { requireExamples: true }) ?? "", /links 1 Dex examples/);
});

test("a revised draft may drop the examples but never link an unknown docs page", () => {
  assert.equal(docsLinkProblem("Hi Ada, no links as asked.", { requireExamples: false }), undefined);
  assert.match(docsLinkProblem("See https://docs.superdurable.io/examples/made-up/ now", { requireExamples: false }) ?? "", /made-up/);
  assert.match(docsLinkProblem("See https://docs.superdurable.io/quick-start/", { requireExamples: false }) ?? "", /not one of the Dex examples/);
});

test("trailing punctuation, a missing slash, http and the zh-Hans copy count as the listed page", () => {
  const body = "见 https://docs.superdurable.io/zh-Hans/examples/customer-refund/ 和 http://docs.superdurable.io/examples/order-processing.";
  assert.equal(docsLinkProblem(body, { requireExamples: true }), undefined);
});
