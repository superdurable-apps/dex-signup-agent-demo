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
// 2 or 3 of them. It is src/signup-agent.ts docsLinkProblem.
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
	return ""
}
