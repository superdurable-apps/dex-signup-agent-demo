package signup_test

import (
	"strings"
	"testing"

	"github.com/superdurable-apps/dex-signup-agent-demo/eino/internal/signup"
)

func TestEmailProblem(t *testing.T) {
	words := func(n int) string { return strings.TrimSpace(strings.Repeat("word ", n)) }
	cases := []struct {
		subject, body string
		isFirstDraft  bool
		want          string
	}{
		{"Welcome to Dex Cloud", "A sign-up agent: https://docs.superdurable.io/build-ai-agents", true, ""},
		{"Welcome", "Reply any time \u2014 I read every message.", true, "em dash"},
		{"Welcome \u2014 Ada", "Hi", false, "em dash"},
		{"Welcome", words(signup.FirstDraftWordLimit), true, ""},
		{"Welcome", words(signup.FirstDraftWordLimit + 1), true, "has 131 words; write at most 130"},
		{"Welcome", words(400), false, ""},
	}
	for _, c := range cases {
		got := signup.EmailProblem(c.subject, c.body, c.isFirstDraft)
		if (c.want == "") != (got == "") || !strings.Contains(got, c.want) {
			t.Errorf("EmailProblem(%q, %q, %v) = %q, want %q", c.subject, c.body, c.isFirstDraft, got, c.want)
		}
	}
	if got := signup.WordCount("\u4f60\u597d\uff0c Dex Cloud - ok"); got != 4 {
		t.Errorf("WordCount = %d, want 4", got)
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
