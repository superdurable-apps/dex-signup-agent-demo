package signup

import (
	"fmt"
	"regexp"
	"strings"
)

var (
	docsExamplePattern = regexp.MustCompile(`https://docs\.superdurable\.io/examples/[a-z0-9-]+/`)
	docsLinkPattern    = regexp.MustCompile("(?i)https?://(?:www\\.)?docs\\.superdurable\\.io[^\\s<>()\"'`\\]]*")
	trailingPunct      = regexp.MustCompile(`[.,;:!?]+$`)
	httpScheme         = regexp.MustCompile(`(?i)^http:`)
)

// DocsExampleLinks are the Dex example pages the prompt lists: the only docs.superdurable.io links an email may carry.
// src/signup-agent.ts docsExampleLinks reads the same prompt.
var DocsExampleLinks = func() map[string]bool {
	links := map[string]bool{}
	for _, link := range docsExamplePattern.FindAllString(SignupAgentPrompt, -1) {
		links[link] = true
	}
	return links
}()

// DocsLinkProblem says why an email's docs links cannot go out, or "" when they can: every docs.superdurable.io link
// must be one of the listed examples (the /zh-Hans copy of a page counts as that page), and the first draft must link
// 2 or 3 of them, at least one an AI agent example. It is src/signup-agent.ts docsLinkProblem.
func DocsLinkProblem(body string, requireExamples bool) string {
	linked := map[string]bool{}
	for _, found := range docsLinkPattern.FindAllString(body, -1) {
		link := trailingPunct.ReplaceAllString(found, "")
		canonical := link
		if !strings.HasSuffix(canonical, "/") {
			canonical += "/"
		}
		canonical = httpScheme.ReplaceAllString(canonical, "https:")
		canonical = strings.Replace(canonical, "://www.", "://", 1)
		canonical = strings.Replace(canonical, "/zh-Hans/examples/", "/examples/", 1)
		if !DocsExampleLinks[canonical] {
			return fmt.Sprintf("the email links %s, which is not one of the Dex examples in your instructions; link only those, exactly as written", link)
		}
		linked[canonical] = true
	}
	if requireExamples && (len(linked) < 2 || len(linked) > 3) {
		return fmt.Sprintf("the email links %d Dex examples; link the 2 or 3 closest to what the applicant wants to build", len(linked))
	}
	if requireExamples {
		for link := range linked {
			if AgentExampleLinks[link] {
				return ""
			}
		}
		return "the email links no AI agent example; link at least one of Sign-up Review Agent, Release Watch Agent and Order Support Agent"
	}
	return ""
}

// AgentExampleLinks are the AI agent examples: a first draft links at least one.
var AgentExampleLinks = map[string]bool{
	"https://docs.superdurable.io/examples/sign-up-review-agent/": true,
	"https://docs.superdurable.io/examples/release-watch-agent/":  true,
	"https://docs.superdurable.io/examples/order-support-agent/":  true,
}

// InviteCodes are the invite codes applicants type into "What brings you here?". Such an answer reaches the agent as
// inviteCode, never as purpose, and the review post labels it. It is src/signup-agent.ts inviteCodes.
var InviteCodes = []string{"durable-friends"}

var nonCodeCharacters = regexp.MustCompile(`[^a-z0-9]`)

func codeForm(text string) string {
	return strings.TrimSuffix(nonCodeCharacters.ReplaceAllString(strings.ToLower(text), ""), "s")
}

// IsInviteCode says whether an answer is one of the invite codes: case, punctuation and spacing aside, with or without
// a final "s".
func IsInviteCode(answer string) bool {
	given := codeForm(answer)
	if given == "" {
		return false
	}
	for _, code := range InviteCodes {
		if codeForm(code) == given {
			return true
		}
	}
	return false
}
