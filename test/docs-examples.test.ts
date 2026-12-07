import assert from "node:assert/strict";
import { test } from "node:test";

import type { Account } from "../src/review-api.ts";
import { agentExampleLinks, docsExampleLinks, docsLinkProblem, firstReviewMessage, isInviteCode, reviewPost, signupAgentPrompt } from "../src/signup-agent.ts";

const refund = "https://docs.superdurable.io/examples/customer-refund/";
const orders = "https://docs.superdurable.io/examples/order-processing/";
const agent = "https://docs.superdurable.io/examples/order-support-agent/";
const billing = "https://docs.superdurable.io/examples/subscription-and-billing-lifecycle/";

test("the prompt lists the twelve Dex examples, each once, three of them agents", () => {
  assert.equal(docsExampleLinks.size, 12);
  for (const link of docsExampleLinks) {
    assert.equal(signupAgentPrompt.split(link).length, 2, link);
  }
  for (const link of agentExampleLinks) {
    assert.ok(docsExampleLinks.has(link), link);
  }
});

test("a first draft links 2 or 3 listed examples, at least one an agent", () => {
  assert.equal(docsLinkProblem(`Hi\n${refund}\n${agent}\n`, { requireExamples: true }), undefined);
  assert.equal(docsLinkProblem(`Hi\n${refund}\n${orders}\n${agent}`, { requireExamples: true }), undefined);
  assert.match(docsLinkProblem(`Hi\n${refund}\n${orders}`, { requireExamples: true }) ?? "", /no AI agent example/);
  assert.match(docsLinkProblem(`Hi\n${agent}`, { requireExamples: true }) ?? "", /links 1 Dex examples/);
  assert.match(docsLinkProblem(`${refund} ${orders} ${agent} ${billing}`, { requireExamples: true }) ?? "", /links 4 Dex examples/);
  assert.match(docsLinkProblem("Hi Ada", { requireExamples: true }) ?? "", /links 0 Dex examples/);
  // The same page twice counts once.
  assert.match(docsLinkProblem(`${agent} ${agent}`, { requireExamples: true }) ?? "", /links 1 Dex examples/);
});

test("a revised draft may drop the examples but never link an unknown docs page", () => {
  assert.equal(docsLinkProblem("Hi Ada, no links as asked.", { requireExamples: false }), undefined);
  assert.equal(docsLinkProblem(`Hi\n${refund}\n${orders}`, { requireExamples: false }), undefined);
  assert.match(docsLinkProblem("See https://docs.superdurable.io/examples/made-up/ now", { requireExamples: false }) ?? "", /made-up/);
  assert.match(docsLinkProblem("See https://docs.superdurable.io/quick-start/", { requireExamples: false }) ?? "", /not one of the Dex examples/);
});

test("trailing punctuation, a missing slash, http and the zh-Hans copy count as the listed page", () => {
  const body = "见 https://docs.superdurable.io/zh-Hans/examples/order-support-agent/ 和 http://docs.superdurable.io/examples/order-processing.";
  assert.equal(docsLinkProblem(body, { requireExamples: true }), undefined);
});

test("an invite code typed as the purpose reaches the agent as inviteCode and is labelled in the review post", () => {
  for (const given of ["durable-friends", "durable-friend", " Durable Friends ", "DURABLE_FRIEND"]) {
    assert.ok(isInviteCode(given), given);
  }
  for (const given of ["", "durable", "Build a durable friend for my kids", "friends"]) {
    assert.ok(!isInviteCode(given), given);
  }
  const account: Account = { accountId: "acct1", email: "leon@example.com", displayName: "leon", profileUrl: "", signupMethod: "password", purpose: "durable-friend", status: "pending_approval", registeredAt: "2026-12-05T00:00:00Z", revision: 1 };
  const facts = JSON.parse(firstReviewMessage(account).split("\n").slice(1).join("\n"));
  assert.equal(facts.inviteCode, "durable-friend");
  assert.equal(facts.purpose, undefined);
  const post = reviewPost(account, { recommendation: "approve", reasons: ["ok"], emailSubject: "Welcome", emailBody: "Hi" }, "pi", "signup-review-acct1");
  assert.match(post, /\*Invite code:\* durable-friend/);
  assert.doesNotMatch(post, /What brings them here/);
});
