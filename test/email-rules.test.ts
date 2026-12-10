import assert from "node:assert/strict";
import { test } from "node:test";

import type { Account } from "../src/review-api.ts";
import { emailProblem, firstDraftWordLimit, firstReviewMessage, isInviteCode, reviewPost, signupAgentPrompt, wordCount } from "../src/signup-agent.ts";

const first = { isFirstDraft: true };
const later = { isFirstDraft: false };

test("no email has an em dash, and the prompt shows the model none", () => {
  assert.equal(emailProblem({ subject: "Welcome to Dex Cloud", body: "A sign-up agent. I read every message." }, first), undefined);
  for (const options of [first, later]) {
    assert.match(emailProblem({ subject: "Welcome", body: "Reply any time \u2014 I read every message." }, options) ?? "", /em dash/);
    assert.match(emailProblem({ subject: "Welcome \u2014 Ada", body: "Hi" }, options) ?? "", /em dash/);
  }
  assert.doesNotMatch(signupAgentPrompt, /\u2014/);
});

test("a first draft over the word limit is refused; a later one may be as long as the reviewers ask", () => {
  const body = (words: number) => Array(words).fill("word").join(" ");
  assert.equal(emailProblem({ subject: "Welcome", body: body(firstDraftWordLimit) }, first), undefined);
  assert.match(emailProblem({ subject: "Welcome", body: body(firstDraftWordLimit + 1) }, first) ?? "", /has 131 words; write at most 130/);
  assert.equal(emailProblem({ subject: "Welcome", body: body(400) }, later), undefined);
  assert.match(signupAgentPrompt, new RegExp(`more than ${firstDraftWordLimit}\\b`));
});

test("the prompt's own email fits the limit, and Chinese counts two characters as a word", () => {
  const start = signupAgentPrompt.indexOf("Hi <first name>,");
  const words = wordCount(signupAgentPrompt.slice(start, signupAgentPrompt.indexOf("For someone most likely", start)));
  assert.ok(words > 70 && words < 110, String(words));
  assert.equal(wordCount("\u4f60\u597d\uff0c Dex Cloud - ok"), 4);
});

test("any link may go in a draft", () => {
  for (const link of ["https://docs.superdurable.io", "https://docs.superdurable.io/build-ai-agents", "https://superdurable.io/blog/"]) {
    assert.equal(emailProblem({ subject: "Welcome", body: `Start here: ${link}` }, first), undefined, link);
  }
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
