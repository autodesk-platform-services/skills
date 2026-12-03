# APS API Essentials Skill

Conventions shared by [Autodesk Platform Services](https://aps.autodesk.com) APIs. The skill helps your agent get past the problems that APS developers hit regardless of API: IDs that differ between APIs, URN encoding, regions, rate limits and `Retry-After`, pagination, async jobs, shared GraphQL patterns, a step-by-step error triage path, and choosing between an SDK and raw REST. It points to the APS docs for details specific to one API instead of copying them.

## Requirements

- Recommended: the [`aps-reference`](../aps-reference/), [`aps-auth`](../aps-auth/), and [`aps-app-management`](../aps-app-management/) skills

## Usage

Ask your agent, for example:

- "Why am I getting 429 API request capacity exceeded?"
- "How do I encode a URN correctly?"
- "Why does my pagination cursor stop working after a few minutes?"
- "How do I paginate GraphQL results with cursors?"
- "Should I use the official .NET SDK or call the REST API directly?"
