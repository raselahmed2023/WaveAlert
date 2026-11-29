# WaveAlert

Bengali-first local weather and disaster-response practice for Bangladesh. The home page retrieves current modelled conditions for the selected division, district or upazila. Open the home page, choose a district and submit a fictional SOS or community report. In the workspace, a coordinator verifies the case and assigns a volunteer alias, a volunteer records progress and assistance, and the coordinator closes the case.

## Run locally

Requires Node.js 24. From the repository root:

```sh
node scripts/build.mjs
node scripts/serve.mjs
```

Open http://localhost:8080/. The build uses Node's TypeScript stripping and bundles a fetch-based server and the public routes. No install or credentials are required.

## Competition status

Theme 02, Connect Communities. Categories, intended users and submission requirements are in [the project scope](docs/product-scope.md). OpenAI ChatGPT/Codex assisted planning, implementation and testing. WaveGuard informed the problem framing.

The public frontend supports location-specific weather, active drill alerts with expiry and share text, a district map, shelter capacity, SOS and community reports, and case tracking by receipt. Public visitors can navigate without choosing a role. The workspace has five practice roles, case transitions, exact duplicate hints, volunteer records, relief stock, shelter updates, bulletins, team messages and case analytics. Drill data is stored on the device. Use fictional details.

On the same browser, enter the government authority workspace, open Team operations, select Bulletin and publish one for a district. Open Alerts to find it and select the district in the weather hero to see it on Home. A coordinator or NGO can similarly register a practice shelter and change its capacity. Open Assistance to create a case and use its reference to follow the timeline.

The offline shell, bilingual location directory and local drill records are available after the service worker completes its initial cache. Interactive map tiles and current weather require a connection. The practice role entry screen is session-scoped. Production identity enforcement, shared records and messaging, official warning ingestion, push delivery, AI inference, verified shelter data and actual dispatch require backend or partner integration.

## Weather and locations

The server exposes `/api/locations` and `/api/weather?place=BD30`. Current temperature, humidity, wind and precipitation come from [Open-Meteo](https://open-meteo.com/). Readings refresh on location change, on demand and every 15 minutes while the page is visible. The server caches successful readings for five minutes. The browser retries the same provider directly if the server request fails. Offline or missing conditions are labelled unavailable.

The selector uses representative coordinates for each administrative area. Location data adapted from [Open Admin Data](https://github.com/open-admin-data/bangladesh-administrative-divisions), copyright 2026 jakkrapongt, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The directory retains bilingual names, identifiers, parent links and coordinates. Weather scenes respect reduced-motion preferences.
