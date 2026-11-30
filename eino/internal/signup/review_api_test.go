package signup_test

// The ReviewAPI client accepts HTTPS anywhere, and plain HTTP only to a Kubernetes Service name or a loopback host.
// Port of test/review-api-url.test.ts.

import (
	"strings"
	"testing"

	"github.com/superdurable-apps/dex-signup-agent-demo/eino/internal/signup"
)

func TestReviewAPIClientURLRule(t *testing.T) {
	for _, baseURL := range []string{
		"https://review-api.example.com",
		"http://superverse-server.superverse-system.svc.cluster.local:8084",
		"http://127.0.0.1:8872",
		"http://localhost:8872",
	} {
		if _, err := signup.NewReviewAPIClient(baseURL, "srk_1_secret"); err != nil {
			t.Errorf("NewReviewAPIClient(%q) = %v, want accepted", baseURL, err)
		}
	}
	for _, baseURL := range []string{
		"http://review-api.example.com",
		"http://superverse-server.superverse-system.svc.cluster.local.example.com:8084",
		"http://svc.cluster.local:8084",
		"ftp://superverse-server.superverse-system.svc.cluster.local",
	} {
		_, err := signup.NewReviewAPIClient(baseURL, "srk_1_secret")
		if err == nil || !strings.HasPrefix(err.Error(), "REVIEW_API_URL must use HTTPS, or HTTP to a Kubernetes Service") {
			t.Errorf("NewReviewAPIClient(%q) = %v, want the URL rule", baseURL, err)
		}
	}
}
