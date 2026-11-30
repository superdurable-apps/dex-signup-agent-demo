// The ReviewAPI and usage clients accept HTTPS anywhere, and plain HTTP only to a Kubernetes Service name or a
// loopback host; each refusal names its own variable.

import assert from "node:assert/strict";
import test from "node:test";

import { ReviewApiClient } from "../src/review-api.ts";
import { UsageApiClient } from "../src/usage-api.ts";

const accepted = [
  "https://review-api.example.com",
  "http://superverse-server.superverse-system.svc.cluster.local:8084",
  "http://127.0.0.1:8872",
  "http://localhost:8872",
];
const refused = [
  "http://review-api.example.com",
  "http://superverse-server.superverse-system.svc.cluster.local.example.com:8084",
  "http://svc.cluster.local:8084",
  "ftp://superverse-server.superverse-system.svc.cluster.local",
];

test("the ReviewAPI client accepts HTTPS, or HTTP to a Kubernetes Service or a loopback host", () => {
  for (const baseUrl of accepted) {
    assert.doesNotThrow(() => new ReviewApiClient({ baseUrl, apiKey: "srk_1_secret" }), baseUrl);
  }
  for (const baseUrl of refused) {
    assert.throws(() => new ReviewApiClient({ baseUrl, apiKey: "srk_1_secret" }), /^TypeError: REVIEW_API_URL must use HTTPS, or HTTP to a Kubernetes Service/, baseUrl);
  }
});

test("the usage client follows the same rule and names its own variable", () => {
  for (const baseUrl of accepted) {
    assert.doesNotThrow(() => new UsageApiClient({ baseUrl, apiKey: "srk_1_secret" }), baseUrl);
  }
  for (const baseUrl of refused) {
    assert.throws(() => new UsageApiClient({ baseUrl, apiKey: "srk_1_secret" }), /^TypeError: ONBOARDING_USAGE_API_URL must use HTTPS, or HTTP to a Kubernetes Service/, baseUrl);
  }
});
