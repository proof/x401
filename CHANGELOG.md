# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- The `x401.proof.com/poppy` Poppy extension page, version 1, at `https://x401.proof.com/poppy/1/`. `/poppy` and `/poppy/` redirect to it.
- Appendix E, a JSON Schema for the `PROOF-RESULT` value (the x401 Error Object, or a deployment-defined object with no `error` member), published at `https://x401.proof.com/spec/0.2.0/schemas/result.json`.
- Appendix D, a JSON Schema for the `PROOF-RESPONSE` value (a Result Artifact or an x401 Token Object), published at `https://x401.proof.com/spec/0.2.0/schemas/response.json`.
- JSON Schema for the conversation message content of the `x401.proof.com/poppy` Poppy extension, published for version 1 of the extension at `https://x401.proof.com/poppy/1/x401-content.schema.json`.

### Changed

- The JSON Schemas are published for each specification version, at `https://x401.proof.com/spec/<version>/schemas/`, with a copy at `https://x401.proof.com/spec/latest/schemas/`. Each schema lists every member of its version and rejects others.
- Appendix C requires an `https` `return_uri`, and `data.request` in an `openid4vp-v1-signed` entry.
- The proof header field table links each header field to its JSON Schema.
- `credential_result_uri` is supplied by the Agent, not issued by the Verifier. The result may be hosted by the Agent, the relaying intermediary, or the remote fulfillment surface. The Verifier fetches an Agent-chosen `https` URL with redirect, address, size, and time bounds. `expires_at` now describes how long the host serves the URL.
- Result binding is delegated to OpenID4VP. The spec no longer describes what a result's audience is; it says a result is bound as OpenID4VP specifies for the request's mode and the transport that delivered it. The earlier text described a signed request as binding the result's audience to the Verifier's identity, which is not what OpenID4VP does over the Digital Credentials API.
- Response encryption follows `response_mode` on both paths: `dc_api.jwt` encrypts natively and on the relayed path (the remote handler produces the JWE); under `dc_api` the result travels in clear text. The relaying intermediary forwards the result unchanged.
- The x401 request object schema URL, used as the embedded `<data>` `$schema` value and as the Appendix C `$id`, is `https://x401.proof.com/spec/0.2.0/schemas/request.json`. The site build publishes Appendix C at that URL. The former `https://x401.id/spec/schemas/request.json` never resolved.
- The Verifier's encryption key is obtained as specified by the OpenID4VP specification. The earlier text named `client_metadata.jwks`, which a Wallet ignores under the `openid_federation:` Client Identifier Prefix.

### Fixed

- By-reference example URL no longer uses a `.well-known` path, which RFC 8615 reserves for registered names.
- Token exchange response table follows RFC 8693 §2.2.1: `issued_token_type` is REQUIRED; `scope` is OPTIONAL when identical to the scope the Agent requested and REQUIRED otherwise.
- Agent Processing Rules no longer refer to the `proof` object removed in 0.2.0.
- Removed a SHOULD NOT sentence about multiple `PROOF-RESPONSE` values that restated, at a weaker level, the MUST NOT single-field-line rule above it.
- Result Artifact and Credential Reference definitions no longer refer to each other in a loop.
- The embedded `<data>` JSON writes `<` and `&` as the JSON escapes `\u003c` and `\u0026`, so the text survives HTML parsing unchanged; Appendix C says `$schema` MUST be set when embedded, matching the section text.
- A `PROOF-RESULT` object that carries an `error` member is the x401 Error Object; deployment-defined objects MUST NOT carry one.
- Examples: `data` is shown as the object the Digital Credentials API returns; the JAR `exp` lands on the same day as the `expires_at` values; the payment warning describes the hint as a small object.
- References: dropped RFC 8414 (never cited); added RFC 3339 (`expires_at`) and RFC 7515 (`x5c`).
- "a x401" → "an x401".
- Site build renders a copy of the current spec at `/spec/<version>/` and serves a `404.html`, so a versioned URL such as `/spec/0.2.0` no longer falls into the root redirect loop.

## [0.2.0]

Reworks the proof requirement from a decomposed OpenID4VP request the Agent assembles into a composed, Verifier-authored Digital Credentials request the Agent executes, relays, or acquires remotely. This is a breaking change to the `proof` object and the VP Artifact.

### Added

- A flat top-level payload whose `presentation_requirements` member is a composed Digital Credentials request (a `DigitalCredentialRequestOptions` value, `{ "requests": [ ... ] }`) authored by the Verifier and usable directly as the `digital` argument to `navigator.credentials.get()`. Each entry uses `protocol: "openid4vp-v1-signed"` (RECOMMENDED) or `"openid4vp-v1-unsigned"`. The x401-specific members (`oauth`, `trust_establishment`, `request_id`, `satisfied_requirements`) sit beside it at the top level.
- A "Verifier Binding" security section describing the two binding modes: a signed request (RECOMMENDED) authenticates the Verifier and pre-authorizes the invocation origin via `client_id`/`expected_origins`; an unsigned request binds to the invoking origin and the Verifier's `nonce`, enabling fulfillment at an origin the Verifier cannot declare in advance at the cost of weaker phishing/harvesting resistance.
- `trust_establishment`, a top-level string whose value is the URL of a DIF Credential Trust Establishment document, as an optional acquisition and discovery hint.
- By-reference presentation delivery: a VP Artifact MAY carry a `presentation_uri` (with optional `expires_at`) that the Verifier dereferences, instead of an inline `response`, for presentations that exceed header size limits or are generated remotely. The Verifier MUST issue a unique URI per presentation; integrity comes from normal proof validation, so no separate digest is carried. New "Presentation by Reference" subsection and `Presentation Reference` term.
- "Obtaining a Presentation" section (with a "Composed Request Invariants" subsection) describing the three ways an Agent obtains a presentation result — native DC API invocation, relay to a wallet or remote service, or fully remote generation and acquisition.
- "Relayed Delivery to a Remote Handler" subsection for the case where an intermediary (e.g. an MCP tool) hands the request to a remote web wallet/service that does not invoke the Digital Credentials API. The intermediary appends an `https` `return_uri` (a new OPTIONAL, intermediary-supplied top-level member) telling the handler where to POST the `{ protocol, data }` presentation result; the handler processes the request's `dcql_query`/`nonce`/`client_metadata` (and, when signed, `client_id` as audience), treats `response_mode: dc_api` and `expected_origins` as not applicable, and returns the result to `return_uri`. Relayed signed requests preserve Verifier audience binding (losing only origin pre-authorization); unsigned fall back to nonce-only binding.
- "Agent Binding Options" informative subsection enumerating optional agent-binding mechanisms (response audience binding, Web Bot Auth / HTTP Message Signatures, mTLS, DPoP, workload identity, delegation evidence) without mandating one.
- "Verifier State and Stateless Operation" note explaining that stateless operation is achievable by encoding verifier-protected state in the OpenID4VP `nonce`, left to the implementer.
- "Consumer Client Compatibility" section framed as an early experiment for consumer AI clients and other body-only HTTP consumers, including an optional HTML `<data value="application/json;x401=proof-required" hidden>{...}</data>` carrier (with a `$schema` marker) that mirrors the route-scoped requirement for header-blind clients, and a "Remote and Out-of-Band Fulfillment" subsection describing how a remote surface can invoke the request and let the Agent acquire the result and replay the route.
- Appendix C "x401 Request Object JSON Schema" (JSON Schema 2020-12), published at `https://x401.id/spec/schemas/request.json`, covering both header-carried and body-embedded forms and requiring top-level `presentation_requirements` with `openid4vp-v1-signed` or `openid4vp-v1-unsigned` entries.

### Changed

- The Verifier now composes the presentation request; previously the Agent composed its own OpenID4VP Authorization Request and was the OpenID4VP client. With a signed request (RECOMMENDED) the Verifier is the relying party, bound via the request signature, `client_id`, and `expected_origins`; with an unsigned request the presentation binds to the invoking origin and the Verifier's `nonce`.
- The payload is flat: its members sit at the top level rather than nested under a `proof` object. The credential query (`dcql_query`), the OpenID4VP `nonce`, and the request expiry (`exp`) all live inside the request, so x401 no longer carries them itself.
- VP Artifact restructured to carry the Digital Credentials API presentation result as `response` (`{ protocol, data }`) inline or a `presentation_uri` by reference; `agent_id` is now OPTIONAL.
- VP response encryption and Agent binding are now OPTIONAL. Proof validation, token issuance, conformance, and security text were reworked so binding to the Agent is an additional, optional layer rather than a requirement.
- `trust_establishment`, `request_id`, and `satisfied_requirements` are OPTIONAL hints/optimizations: only `presentation_requirements` and `oauth` are needed by the protocol itself. `request_id`/`satisfied_requirements` support cross-route token reuse and are not inputs to proof validation or token issuance, and issuer enforcement is governed by DCQL `trusted_authorities` in the request, not by `trust_establishment`.
- "Agent-Generated Verifiable Presentation" replaced by "Obtaining a Presentation"; the W3C Digital Credentials API and the OpenID4VP DC API profile were promoted to normative references.
- Tightened the "Status Code Independence" subsection of `HTTP Semantics` to scope the `MUST` requirement for `PROOF-REQUIRED` to responses whose whole representation would be changed by fulfilling a single set of proof requirements, keeping the main protocol body focused on header-driven, whole-response gating.
- Bumped the payload, error object, and token object `version`, and the spec version, to `0.2.0`.

### Removed

- The `proof` wrapper object and the decomposed members it formerly held: `proof.presentation_protocol`, `proof.dcql_query`, `proof.scope`, `proof.challenge`, and the `proof.issuers` object (replaced by the top-level `trust_establishment` string).
- The `x401:<base64url-verifier-id>:<nonce>` Verifier Challenge value format and the normative "Verifier Challenge Construction and Correlation" rules (including the ≥128-bit nonce requirement and the two correlation models). Verifier identity now comes from the request itself (the signature and `client_id` when signed; the invoking origin when unsigned), and nonce composition is left to OpenID4VP and the implementer.
- The agent-composed OpenID4VP request construction rules and the `scope`-based payload variant.
