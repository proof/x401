# x401 extension

## Introduction

A Company might need to know a User behind a Personal Agent. For example, a sports betting Company
might need to have proof that the User behind the Personal Agent is above a certain age.

The x401 extension adds a mechanism by which Companies and Personal Agents can agree on how to
request, present and verify credentials.

1. The Personal Agent makes a request, the Company returns an x401 proof-request for the credential
   and the claims it needs ([section 3](#asking-for-proof)).
2. The Personal Agent gets a credential presentation from the User's Credential Manager
   ([section 4](#getting-the-presentation)).
3. The Personal Agent makes the same request again with the x401 proof-response, the Company
   verifies it and answers as it would have without this extension, or rejects the result
   ([sections 5](#sending-the-result) and [6](#verifying-the-result)).

This guarantees two things:

- **The credential comes from an Issuer the Company trusts.** The Company cryptographically verifies
  the credential presentation and that the credential was issued by a trusted Issuer.
- **The credential is tied to the Session.** The Company binds the proof-request's `nonce` to the
  Session `sid` and User ID `sub` that triggered the credential requirement.

This page defines version 1 of the `x401.proof.com/poppy` extension. It defines the exchange in a
Session, at APIs, MCP servers and conversations.

Terms from the specifications this page builds on:

| Term | Meaning |
| --- | --- |
| Credential Manager | The software that holds the User's credentials and answers a request for one |
| Credential | A credential in a format that OpenID4VP supports ([OpenID4VP Appendix B](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#appendix-B)), such as a W3C Verifiable Credential, an SD-JWT VC or an ISO mdoc |
| Issuer | The party that signs a credential |
| Origin | The identifier a platform reports for the caller of the Digital Credentials API ([OpenID4VP 2](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-2)) |
| DCQL | The query language that states which credential and which claims a request asks for ([OpenID4VP 6](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-6)) |
| Result Artifact | The object x401 defines to carry a Credential Manager's result, inline or by reference |

## Advertising support

A Company that supports this extension lists it in `extensions` in its `poppy.json` ([spec
3.3](https://personalagentprotocol.org/docs/1.0/spec#extensions)):

::: example Excerpt from poppy.json
```json
"extensions": {
  "x401.proof.com/poppy": [{ "version": "1" }]
}
```
:::

Support means that the Company composes x401 proof requests, accepts results at the interfaces
where it asks for them, and verifies them as [section 6](#verifying-the-result) defines.

A Personal Agent that supports this extension declares it in `Poppy-Extensions` ([spec
3.4](https://personalagentprotocol.org/docs/1.0/spec#versions)):

::: example Request header: Personal Agent → Company
```http
Poppy-Extensions: "x401.proof.com/poppy";v="1"
```
:::

A Personal Agent that has the Digital Credentials API invoked for a Company's request lists the
Origins where it is invoked, in `extensions` in its client metadata document ([spec
4.1](https://personalagentprotocol.org/docs/1.0/spec#agent-identity)):

::: example Excerpt from the client metadata document
```json
"extensions": {
  "x401.proof.com/poppy": { "origins": ["https://agent.example"] }
}
```
:::

The Personal Agent MUST list in `origins` every Origin where it has the Digital Credentials API
invoked for a Company's request.

Support means that the Personal Agent reads a proof requirement, gets a result for the Company's
request, and sends the result through the interface that asked for it.

A Company MUST NOT send a proof requirement to a request that doesn't declare its expected version
of this extension. When that request needs a credential, the Company refuses it with
`extension_required`, `extension` set to `x401.proof.com/poppy`, and `version` set to its expected
version ([spec 3.3](https://personalagentprotocol.org/docs/1.0/spec#extensions)):

::: example Response: Company → Personal Agent
```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{ "error": "extension_required", "extension": "x401.proof.com/poppy", "version": "1" }
```
:::

An MCP server returns `extension_required` only to refuse the Personal Agent entirely ([spec
7](https://personalagentprotocol.org/docs/1.0/spec#apis)). A tool returns an error result, with
`isError` set to `true`, that names the extension and its version.

In conversations, this extension's content is in `extensions["x401.proof.com/poppy"]` ([spec
8.4](https://personalagentprotocol.org/docs/1.0/spec#message-fields)). Its JSON Schema is
[x401-content.schema.json](https://x401.proof.com/poppy/1/x401-content.schema.json).

| Member | Sent by | Description |
| --- | --- | --- |
| `proof_request` | Company | The x401 payload, as `PROOF-REQUEST` carries it |
| `proof_result` | Company | The x401 object, as `PROOF-RESULT` carries it |

## Asking for proof

A Company that needs a credential for a request answers with the x401 payload. The payload holds
the OpenID4VP request in `credential_requirements.digital`. Its JSON Schema is
[request.json](https://x401.proof.com/spec/0.2.0/schemas/request.json).

The Company MUST compose a signed OpenID4VP request (`openid4vp-v1-signed`).

The Company MUST set the request's `nonce` to a random part, a period, and a hash part. The random
part is a fresh, cryptographically random value, as [OpenID4VP 5.2](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-5.2) requires for
`nonce`, base64url-encoded without padding. The hash part
is the SHA-256 hash of the random part, a line feed, the Session JWT's `aud`, a line feed, its
`iss`, a line feed, its `sid`, a line feed, and its `sub`, in ASCII, base64url-encoded without
padding.

::: example Hash input, with the line feeds shown
```text
iBoPN4Xeu6dvaDM78pqkYjXDNqT0Y0ChvwqnhrA7Y4Y
https://auth.example.com
https://agent.example/agent.json
s_4Qa7Hk2
u_Lw8eR3pT
```
:::

::: example nonce
```text
iBoPN4Xeu6dvaDM78pqkYjXDNqT0Y0ChvwqnhrA7Y4Y.3T1vQ8x0uuyc4MzDkHw94uS2POPSUef5FA-Ow0MkaSg
```
:::

A request can hold more than one entry in `requests`, and the Credential Manager chooses the entry
it answers. The Company MUST use the same `nonce` in every entry.

The Company MUST require cryptographic holder binding for every credential, as [OpenID4VP
6.1](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-6.1) specifies.

When the Personal Agent's client metadata document lists `origins` ([section 2](#advertising-support)), the Company MUST set the
request's `expected_origins` to them
([OpenID4VP A.2](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#appendix-A.2)).
x401 relayed delivery has no invoking Web origin and doesn't use the field.

The Company SHOULD set `response_mode` to `dc_api.jwt`
([OpenID4VP A.2](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#appendix-A.2)).
The Credential Manager then encrypts the result for the Company, so that the Personal Agent and any
party that relays the result can't read the User's claims.

The Company SHOULD ask only for the claims that its decision needs.

The Company SHOULD NOT offer the x401 OAuth token exchange (`oauth`). It accepts the Session
instead, as [section 6](#verifying-the-result) defines.

### APIs

The API responds with HTTP 403, the payload in `PROOF-REQUEST`, and a JSON body with `error` set to
`proof_required`:

::: example Response: Company → Personal Agent
```http
HTTP/1.1 403 Forbidden
PROOF-REQUEST: eyJzY2hlbWUiOiJ4NDAxIiwidmVyc2lvbiI6IjAuMi4wIiwi…
Cache-Control: no-store
Content-Type: application/json

{ "error": "proof_required" }
```
:::

### MCP

The tool returns an error result, with `isError` set to `true`, and the payload in
`structuredContent["x401.proof.com/poppy"].proof_request`. The payload is the same JSON object that
`PROOF-REQUEST` carries:

::: example Tool result: Company → Personal Agent
```json
{
  "isError": true,
  "content": [{ "type": "text", "text": "Not done yet. This needs a verified credential." }],
  "structuredContent": {
    "x401.proof.com/poppy": {
      "proof_request": {
        "scheme": "x401",
        "version": "0.2.0",
        "credential_requirements": { "digital": { "requests": [{ "protocol": "openid4vp-v1-signed", "data": { "request": "eyJhbGciOiJF…" } }] } }
      }
    }
  }
}
```
:::

### Conversations

A Company message carries the payload in `extensions["x401.proof.com/poppy"].proof_request` ([spec
8.4](https://personalagentprotocol.org/docs/1.0/spec#message-fields)):

::: example Event: Company → Personal Agent
```json
{
  "id": "evt_c7",
  "type": "message",
  "created_at": "2026-11-18T19:05:00Z",
  "message": {
    "id": "msg_r9Lf",
    "role": "company",
    "author": { "type": "agent" },
    "text": "I can tell you that once I can check your age.",
    "extensions": {
      "x401.proof.com/poppy": {
        "proof_request": { "scheme": "x401", "version": "0.2.0", "credential_requirements": { "digital": { "requests": [{ "protocol": "openid4vp-v1-signed", "data": { "request": "eyJhbGciOiJF…" } }] } } }
      }
    }
  }
}
```
:::

The Company decides which messages need a credential, and which later messages a verified result
applies to.

### Websites

A Company that needs a credential on its website asks for it natively using the Digital Credentials
API.

## Getting the presentation

The Personal Agent reads the `nonce` from the request.

The Personal Agent MUST make the hash part again from the `aud`, `iss`, `sid` and `sub` of its own
Session JWT, and compare it with the hash part in the `nonce` of every entry in `requests`. When one
differs, the Personal Agent MUST NOT get a presentation for the request.

The Personal Agent has `credential_requirements` invoked through the Digital Credentials API at an
Origin it lists in `origins` ([section 2](#advertising-support)), or gives the request to a Credential Manager through x401 relayed
delivery.

The Personal Agent SHOULD keep the proof request out of its model's context.

## Sending the result

The Personal Agent sends the Result Artifact that
[x401 0.2.0](https://x401.proof.com/spec/0.2.0/) defines. Its JSON Schema is
[response.json](https://x401.proof.com/spec/0.2.0/schemas/response.json).

The Personal Agent MUST send the result in the Session that received the proof request ([section 4](#getting-the-presentation)).

The Personal Agent MUST keep the Result Artifact out of its model's context.

### APIs

The Personal Agent retries the request with the Result Artifact in `PROOF-RESPONSE`, as [x401
0.2.0](https://x401.proof.com/spec/0.2.0/#route-retry-headers) specifies:

::: example Request: Personal Agent → Company
```http
GET https://api.example.com/catalog/spirits
Poppy-Session: eyJ0eXAiOiJwb3BweS1zZXNzaW9uK2p3dCIs…
Poppy-Version: 1.0
Poppy-Extensions: "x401.proof.com/poppy";v="1"
PROOF-RESPONSE: eyJjcmVkZW50aWFsX3Jlc3VsdCI6eyJwcm90b2NvbCI6…
```
:::

### MCP

The Personal Agent calls the same tool again, with the same arguments, and the Result Artifact in
`_meta["x401.proof.com/poppy"]`:

::: example Tool call: Personal Agent → Company
```json
{
  "jsonrpc": "2.0",
  "id": 9,
  "method": "tools/call",
  "params": {
    "name": "list_spirits",
    "arguments": { "region": "islay" },
    "_meta": { "x401.proof.com/poppy": { "credential_result": { "protocol": "openid4vp-v1-signed", "data": { "response": "eyJhbGciOiJFQ0RILUVT…" } } } }
  }
}
```
:::

### Conversations

The Personal Agent puts the Result Artifact in `PROOF-RESPONSE`, on any request it sends in the
conversation. A message carries it here:

::: example Request: Personal Agent → Company
```http
POST https://api.example.com/poppy/conversations/cnv_8f3Kd2/messages
Poppy-Session: eyJ0eXAiOiJwb3BweS1zZXNzaW9uK2p3dCIs…
Poppy-Version: 1.0
Poppy-Extensions: "x401.proof.com/poppy";v="1"
PROOF-RESPONSE: eyJjcmVkZW50aWFsX3Jlc3VsdCI6eyJwcm90b2NvbCI6…
Content-Type: application/json

{
  "id": "msg_Hc72PwZn4eKs1QxB",
  "message": { "author": { "type": "agent" }, "text": "Here you go." }
}
```
:::

## Verifying the result

The Company MUST verify the result, including its binding, as
[x401 0.2.0](https://x401.proof.com/spec/0.2.0/) defines. At MCP, the tool and its arguments take
the place of x401's route and method. When the request was invoked through the
Digital Credentials API, the Origin of the request is an Origin that the Personal Agent lists in
`origins` ([section 2](#advertising-support)).

The Company MUST check that the result arrives in the Session that its `nonce` commits to ([section 3](#asking-for-proof)).

A Company that rejects a result returns an x401 Error Object, in the carrier that asked for the
proof:

| Interface | Ask | Rejection |
| --- | --- | --- |
| API | `PROOF-REQUEST` header field | `PROOF-RESULT` header field |
| MCP | `structuredContent["x401.proof.com/poppy"].proof_request` | `structuredContent["x401.proof.com/poppy"].proof_result`, with `isError` set to `true` |
| Conversations | `extensions["x401.proof.com/poppy"].proof_request` in a Company message | `extensions["x401.proof.com/poppy"].proof_result` in a Company message |

At an API, the Company answers a rejected result with HTTP 403 and `proof_required` in the body.

A Company that asks again MAY put a new proof request, with a new `nonce`, in the response or message
that carries the rejection.

After a result verifies, a Company MAY accept the Session for the same requirement on later
requests, while the credential is valid.

## Security considerations

An x401 payload and the text with it are content from the Company. The [specification's rules for
untrusted content](https://personalagentprotocol.org/docs/1.0/spec#untrusted-content) apply to them.

### What a presentation proves

A presentation shows that a Credential Manager held a credential that matches the Company's DCQL
query, and that the Credential Manager made the presentation for the Company's request.

The strength of a presentation comes from the Issuer and from the Issuer's holder binding. The
Credential Manager decides how it asks the User, and an Issuer decides which Credential Managers
hold the credentials it issues.

### A request sent by another Company

A Company can send a Personal Agent a proof request that another Company composed, or compose its
own request around another Company's `nonce`. The hash part of the `nonce` ([section 3](#asking-for-proof)) comes from the
Session that receives the requirement, so the comparison in [section 4](#getting-the-presentation) mitigates both scenarios: a
Personal Agent in another Session reads a hash part that its own Session's claims don't make.

The checks in [section 4](#getting-the-presentation) rely on the Personal Agent. A Company chooses which Personal Agents it
accepts ([spec 4.1](https://personalagentprotocol.org/docs/1.0/spec#agent-identity)).

### Linking Users across Companies

User IDs are pairwise, so Companies can't match Users with each other ([spec
5.1](https://personalagentprotocol.org/docs/1.0/spec#user-ids)). Presentations of one credential can carry the same holder binding key,
so two Companies that each hold a presentation of it can match the User. An Issuer decides whether
its credentials carry a key that lasts across presentations. A Company can ask for credential types
that support zero-knowledge proofs.

## References

| Specification | Where |
| --- | --- |
| x401 0.2.0 | https://x401.proof.com/spec/0.2.0/ |
| OpenID for Verifiable Presentations 1.0 | https://openid.net/specs/openid-4-verifiable-presentations-1_0.html |
| Digital Credentials API | https://www.w3.org/TR/digital-credentials/ |
