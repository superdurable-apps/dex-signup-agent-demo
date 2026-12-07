package signup_test

import (
	"strings"
	"testing"

	"github.com/superdurable-apps/dex-signup-agent-demo/eino/internal/signup"
)

func TestDocsLinkProblem(t *testing.T) {
	const (
		refund  = "https://docs.superdurable.io/examples/customer-refund/"
		orders  = "https://docs.superdurable.io/examples/order-processing/"
		agent   = "https://docs.superdurable.io/examples/order-support-agent/"
		billing = "https://docs.superdurable.io/examples/subscription-and-billing-lifecycle/"
	)
	if len(signup.DocsExampleLinks) != 12 {
		t.Fatalf("the prompt lists %d Dex examples, want 12", len(signup.DocsExampleLinks))
	}
	cases := []struct {
		body    string
		require bool
		want    string
	}{
		{"Hi\n" + refund + "\n" + agent + "\n", true, ""},
		{refund + " " + orders + " " + agent, true, ""},
		{refund + " " + orders, true, "no AI agent example"},
		{refund + " " + orders, false, ""},
		{"Hi " + agent, true, "links 1 Dex examples"},
		{agent + " " + agent, true, "links 1 Dex examples"},
		{refund + " " + orders + " " + agent + " " + billing, true, "links 4 Dex examples"},
		{"Hi Ada", true, "links 0 Dex examples"},
		{"Hi Ada, no links as asked.", false, ""},
		{"See https://docs.superdurable.io/examples/made-up/ now", false, "made-up"},
		{"See https://docs.superdurable.io/quick-start/", false, "not one of the Dex examples"},
		{"见 https://docs.superdurable.io/zh-Hans/examples/customer-refund/ 和 http://docs.superdurable.io/examples/order-support-agent.", true, ""},
	}
	for _, c := range cases {
		got := signup.DocsLinkProblem(c.body, c.require)
		if (c.want == "") != (got == "") || !strings.Contains(got, c.want) {
			t.Errorf("DocsLinkProblem(%q, %v) = %q, want %q", c.body, c.require, got, c.want)
		}
	}
}

func TestInviteCodes(t *testing.T) {
	for _, given := range []string{"durable-friends", "durable-friend", " Durable Friends ", "DURABLE_FRIEND"} {
		if !signup.IsInviteCode(given) {
			t.Errorf("IsInviteCode(%q) = false", given)
		}
	}
	for _, given := range []string{"", "durable", "Build a durable friend for my kids", "friends"} {
		if signup.IsInviteCode(given) {
			t.Errorf("IsInviteCode(%q) = true", given)
		}
	}
	purpose := "durable-friend"
	message := signup.FirstReviewMessage(signup.Account{AccountID: "acct1", Email: "leon@example.com", RegisteredAt: "2026-12-05T00:00:00Z", Purpose: &purpose})
	if !strings.Contains(message, `"inviteCode": "durable-friend"`) || strings.Contains(message, `"purpose"`) {
		t.Errorf("first message = %s", message)
	}
}
