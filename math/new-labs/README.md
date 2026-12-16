# Math concept labs

Fractions, geometry, integers, probability, exponential change and trigonometry use the Academy's existing HiveLab flow and the six optional Universal Learning guides. engine.js owns the questions and numerical models. app.js renders Canvas diagrams with text equivalents and handles the controls. Each new lab uses a distinct progress key under the existing local-only math store. There are no new runtime dependencies.

The grade ranges are suggestions. The samples represent equally likely draws with replacement using a seeded pseudo-random generator. Values shown in the models are rounded when needed. Diagrams fit their frames, so compare labeled dimensions across examples. Growth steps are discrete. The dashed line adds the initial change at each step, even when that produces an unrealistic negative value.

Run from the repository root with Node 22 or newer.

    for test in math/*/engine.test.js; do node "$test"; done

For the browser tests, serve the root with python3 -m http.server 8000 --bind 127.0.0.1 and run node math/new-labs/browser.cjs with Playwright 1.56.1, Chromium and WebKit installed in a test environment. MATH_PLAYWRIGHT may point to that Playwright module. Browser emulation does not cover physical devices or assistive technology.

To roll back, revert the changes together and bump the Math service worker cache name. Existing lesson URLs and local progress IDs remain unchanged.
