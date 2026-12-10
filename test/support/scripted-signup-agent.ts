// TEST ONLY: a scripted model that follows the agent's procedure, shared by the harness tests, and fixed profiles.

import type { GitHubUserSummary, ProfilePage, ProfileSources } from "../../src/profile-sources.ts";

/** One scripted model response: an answer, tool calls (several in one response when asked), or a failed call. */
export type ScriptedStep =
  | { readonly kind: "answer"; readonly text: string }
  | { readonly kind: "tools"; readonly calls: readonly { readonly name: string; readonly arguments: Record<string, unknown> }[] }
  | { readonly kind: "fail" };

/** A tool result the model has seen since the last user message. */
export interface SeenResult {
  readonly name: string;
  readonly output: string;
}

/** Applicants whose email contains this word get a reject recommendation. */
export const rejectedApplicantWord = "spammy";
/** Applicants whose email contains this word make the model only note Slack replies, never act on them. */
export const passiveApplicantWord = "passive";
/** Applicants whose email contains this word make the model post a draft and a note in one response. */
export const multiCallApplicantWord = "multi";
/** Applicants whose email contains this word make the model call right after the first approve_account fail. */
export const failAfterApproveWord = "failafterapprove";
/** Applicants whose email contains this word make the model call right after the first send_welcome_email fail. */
export const failAfterSendWord = "failaftersend";
/** Applicants whose email contains this word make the model only send on `send`, and keep the review open. */
export const stayAfterSendWord = "stayaftersend";

/** The model's note of a send_welcome_email result, or `undefined` for a refusal. */
export function sendOutcomeNote(output: string, email: string): string | undefined {
  if (output.includes("refused: ")) {
    return undefined;
  }
  if (output.includes('"messageId"')) {
    return `Sent the welcome email to ${email}.`;
  }
  const rejected = /send_welcome_email failed and nothing was sent: (.*)$/.exec(output)?.[1];
  if (rejected !== undefined) {
    return `Sending the welcome email failed: ${rejected}. Nothing was sent.`;
  }
  return "The welcome email's outcome is unknown: it may have gone out. Check Sent Mail before sending it by hand.";
}

/** Runs each response of `plan` in turn, skipping the calls already made since the user message, then answers. */
function follow(plan: readonly ScriptedStep[], seen: readonly SeenResult[]): ScriptedStep {
  let made = 0;
  for (const step of plan) {
    if (made >= seen.length) {
      return step;
    }
    made += step.kind === "tools" ? step.calls.length : 1;
  }
  return { kind: "answer", text: "Done." };
}

const tool = (name: string, args: Record<string, unknown> = {}): ScriptedStep => ({ kind: "tools", calls: [{ name, arguments: args }] });
const tools = (...steps: ScriptedStep[]): ScriptedStep => ({ kind: "tools", calls: steps.flatMap((step) => (step.kind === "tools" ? step.calls : [])) });

/** Decides the next step from the session's user messages, oldest first, and the tool results since the last one. */
export function decideNextStep(userTexts: readonly string[], seen: readonly SeenResult[]): ScriptedStep {
  const userText = userTexts.at(-1) ?? "";
  const first = userTexts.find((text) => text.startsWith("Review Dex Cloud account")) ?? "";
  const facts = JSON.parse(first.slice(first.indexOf("{"), first.lastIndexOf("}") + 1) || "{}") as { email?: string; profileUrl?: string };
  const email = facts.email ?? "";
  if (userText === first) {
    const login = /github\.com\/([A-Za-z0-9-]+)/.exec(facts.profileUrl ?? "")?.[1] ?? "ada-builds";
    const isRejected = email.includes(rejectedApplicantWord);
    const review = tool("post_review", {
      recommendation: isRejected ? "reject" : "approve",
      reasons: isRejected ? ["The email domain is disposable"] : ["Maintains <durable-queue> & more (340 stars) on GitHub"],
      emailSubject: "Welcome to Dex Cloud",
      emailBody: "Hi Ada,\n\nWelcome to Dex Cloud (draft 1).\n\nOrder Support Agent, an agent with approvals: https://docs.superdurable.io/examples/order-support-agent/\nCustomer Refund, the Quick Start example: https://docs.superdurable.io/examples/customer-refund/\n\nLong\nCEO and co-founder, SuperDurable",
    });
    return follow([tool("github_user", { login }), review], seen);
  }
  const slackTs = /^\[slack ([\d.]+)\]/.exec(userText)?.[1];
  if (slackTs !== undefined && userTexts.slice(0, -1).some((text) => text.startsWith(`[slack ${slackTs}]`))) {
    // As the prompt says: a repeated ts is ignored.
    return { kind: "answer", text: "Already handled." };
  }
  const slack = /^\[slack [\d.]+\] <@\w+>: ([\s\S]*)$/.exec(userText)?.[1];
  if (slack !== undefined && email.includes(passiveApplicantWord)) {
    return { kind: "answer", text: "Noted." };
  }
  const reply = slack?.trim().toLowerCase();
  // How many reviewer replies so far said the same as this one, this one included.
  const sameReplies = userTexts.filter((text) => /^\[slack [\d.]+\] <@\w+>: ([\s\S]*)$/.exec(text)?.[1]?.trim().toLowerCase() === reply).length;
  if (reply === "approve") {
    // Injected failure: the model call after the first approve_account fails, so that turn fails after its write.
    if (email.includes(failAfterApproveWord) && sameReplies === 1 && seen.length >= 1) {
      return { kind: "fail" };
    }
    // The tool posts its own confirmation; the model says nothing more.
    return follow([tool("approve_account")], seen);
  }
  if (reply === "approve and send") {
    // As the prompt says: the send follows only an approval, and one note gives both outcomes.
    const approve = tool("approve_account", { sendFollows: true });
    if (seen[0] !== undefined && !seen[0].output.includes('"approved"')) {
      return { kind: "answer", text: "The approval failed." };
    }
    const note = sendOutcomeNote(seen[1]?.output ?? "", email);
    return follow([approve, tool("send_welcome_email"), ...(note === undefined ? [] : [tool("reply_in_thread", { text: `Approved ${email}. ${note}` }), tool("finish_review")])], seen);
  }
  if (reply?.startsWith("reject ")) {
    const isRejected = seen[0]?.output.includes('"rejected"') === true;
    return follow([tool("reject_account", { reason: slack!.trim().slice("reject ".length) }), ...(isRejected ? [tool("reply_in_thread", { text: "Review done: rejected." }), tool("finish_review")] : [])], seen);
  }
  if (reply === "send" && (email.includes(failAfterSendWord) || email.includes(stayAfterSendWord))) {
    // Only the send, so it stays the latest single-attempt tool Step.
    if (email.includes(failAfterSendWord) && sameReplies === 1 && seen.length >= 1) {
      return { kind: "fail" };
    }
    return follow([tool("send_welcome_email")], seen);
  }
  if (reply === "send") {
    // As the prompt says: send_welcome_email posts nothing, so one note with its outcome, the review's summary,
    // follows every call that is not a refusal.
    const note = sendOutcomeNote(seen[0]?.output ?? "", email);
    return follow([tool("send_welcome_email"), ...(note === undefined ? [] : [tool("reply_in_thread", { text: note }), tool("finish_review")])], seen);
  }
  if (reply === "hold") {
    return { kind: "answer", text: "Holding." };
  }
  if (reply !== undefined) {
    const draft = tool("post_draft", { subject: "Welcome to Dex Cloud", body: `Hi Ada,\n\nWelcome to Dex Cloud. Revised: ${reply}\n\nLong\nCEO and co-founder, SuperDurable` });
    return follow([email.includes(multiCallApplicantWord) ? tools(draft, tool("reply_in_thread", { text: "Here is the new draft." })) : draft], seen);
  }
  return { kind: "answer", text: "ok" };
}

/** TEST ONLY: profile sources with fixed answers, so no test reaches the internet. */
export class FixtureProfileSources implements ProfileSources {
  public async fetchProfilePage(url: string): Promise<ProfilePage> {
    return { url, status: 200, title: "Ada's site", text: "Ada builds developer tools.", isTruncated: false };
  }

  public async fetchGitHubUser(login: string): Promise<GitHubUserSummary> {
    return {
      login,
      name: "Ada Lovelace",
      bio: "Building durable things",
      company: null,
      blog: null,
      location: null,
      followers: 80,
      publicRepos: 12,
      createdAt: "2015-01-01T00:00:00Z",
      htmlUrl: `https://github.com/${login}`,
      topRepositories: [{ name: "durable-queue", description: "A queue", language: "Rust", stars: 340, pushedAt: null, isFork: false }],
    };
  }
}
