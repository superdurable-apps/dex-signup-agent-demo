package signup

import (
	"fmt"
	"regexp"
	"strings"
)

// FirstDraftWordLimit is the most words a first draft may have: the email for an applicant with no purpose has about
// 100. It is src/signup-agent.ts firstDraftWordLimit.
const FirstDraftWordLimit = 130

var cjkCharacter = regexp.MustCompile(`[\x{3040}-\x{30ff}\x{3400}-\x{9fff}\x{ac00}-\x{d7af}]`)
var word = regexp.MustCompile(`\S*[\p{L}\p{N}]\S*`)

// WordCount counts the words of a text; two Chinese, Japanese or Korean characters count as one word.
func WordCount(text string) int {
	characters := len(cjkCharacter.FindAllString(text, -1))
	return len(word.FindAllString(cjkCharacter.ReplaceAllString(text, " "), -1)) + (characters+1)/2
}

// EmailProblem says why an email cannot be posted as a draft, or "" when it can: no email has an em dash, and the first
// draft has at most FirstDraftWordLimit words. Later drafts follow the reviewers, who may ask for a longer one. It is
// src/signup-agent.ts emailProblem.
func EmailProblem(subject, body string, isFirstDraft bool) string {
	if strings.ContainsAny(subject+body, "\u2014\u2015") {
		return "the email has an em dash; write a period, a comma or a colon instead"
	}
	if words := WordCount(body); isFirstDraft && words > FirstDraftWordLimit {
		return fmt.Sprintf("the email has %d words; write at most %d, signature included", words, FirstDraftWordLimit)
	}
	return ""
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
