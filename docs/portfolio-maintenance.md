# Professional QA portfolio — maintenance guide

## Install the update

Copy the new index.html, styles.css and projects/playwright-javascript.html into your portfolio repository. Retain assets/profile-pic.jpg (your personal photo was not attached to this task). The Playwright detail page uses the existing assets/js/project-status.js and docs/framework-architecture.md and docs/project-status.md. The archive includes the previous Ticket 09 copies as fallbacks; if your working repository already has newer versions, retain those newer copies. Check the status script against the actual data contract and publication workflow if it has changed.

This is a static website intended for your existing GitHub Pages hosting. No build system, CMS, account, database, analytics service or payment system is required. Client and project updates are made through Git commits. No project or client claims are generated automatically.

The current detailed Playwright architecture and status sections were moved to projects/playwright-javascript.html. Existing old homepage deep links (#framework-architecture, #project-status) have matching navigation targets on the home page; use the actual new detail page URLs in external references. Earlier general knowledge, certification/learning and roadmap blocks were consolidated into Services, About and the project directory rather than repeated on the home page. The roadmap reflects project tracks, not confirmed implementation status.

## Add a repository project

The homepage has one live local Playwright showcase and five honest planned entries. Each entry has an ID: robot-framework, cypress, mobile-automation, api-automation, manual-testing. When you create a real page, find that article in index.html and:

1. Change the badge from Planned to the accurate status, e.g. In development or Published.
2. Replace the planned description with actual implemented capabilities.
3. Replace the span with a live link. Use a relative URL for a page in this repository, or the exact HTTPS address of a page in your other repository. Do NOT insert a guessed GitHub Pages URL.
4. Test the destination in a private browser window.
5. Use the same approach for additional projects.

Before:
```html
<span class="project-status planned">Planned</span>
<span class="project-pending">Project page planned</span>
```

After the actual page exists (example for a local page):
```html
<span class="project-status active">Published</span>
<a class="home-button green-button" href="projects/robot-framework.html">View project</a>
```

For a page hosted in another repository, use the actual published HTTPS URL in the href; add target="_blank" and rel="noopener noreferrer" and an accessible new-tab indication if you prefer a new tab. The local path above is an example only; the ZIP does not create the Robot Framework project page or any of the other four future pages.

Each project detail page should contain:
- concise challenge and scope, technology, implementation status;
- repository link, setup and execution instructions;
- architecture and test strategy;
- real CI evidence and reports, with dated timestamps and clear unavailable states;
- actual verified results, limitations and next steps.
- link back to the main portfolio.

You can use the supplied Playwright detail page as a structural reference, but do not copy its Playwright-specific claims or its status API to other repositories unchanged.

## Add an approved client case study

There are no claimed client names, logos, testimonials or results in the initial site. Get written permission before publishing identifiable client names, logos, screenshots, metrics, quotes or proprietary implementation details. You may publish an anonymized case study only when permitted by your engagement or NDA. Remove user data, credentials, internal URLs and sensitive business information. Never commit such data to a public repository.

Once permission exists, insert the following structure in the clients section before the client-panel, replacing every bracketed placeholder with approved facts:

```html
<div class="client-grid">
  <article class="home-card">
    <h3>[Approved client or anonymous industry]</h3>
    <p><strong>Challenge:</strong> [Approved problem summary]</p>
    <p><strong>Work delivered:</strong> [Specific work you performed]</p>
    <p><strong>Outcome:</strong> [Verified result and measurement period]</p>
    <a class="home-button green-button" href="case-studies/approved-case-study.html">Read case study</a>
  </article>
</div>
```

The example URL is not created by this package; add the corresponding case-study page first or omit the link. Add each further article inside the same client-grid. If approved, save a logo or image under assets/clients/ and include descriptive alt text. A result does not need a number; if measurable, include the baseline, comparison period, sample size when relevant, and scope. Obtain permission for testimonial wording and attribution. Do not include unpublished sample cards on the live site.

A public user-upload form or admin editor is NOT included. If you later want a private content editor, use an authenticated CMS or repository management workflow with review and permissions, not an anonymous upload on GitHub Pages.

## Professional positioning

Lead with the business problems you address: regression confidence, reliable CI feedback, and evidence-based release decisions. Use the home page for clients and project discovery; reserve long architecture explanations and metrics for technical project pages. Keep only projects that add distinct evidence and do not represent planned projects as completed. Consider adding verified credentials, approved testimonials, anonymized case studies, and a downloadable resume once available. Offer concrete scoped engagements (assessment, framework starter, pipeline/reporting improvements), with scope and pricing discussed after discovery. The email CTA opens a mail client; it does not submit a server-side form.

## Check your site before publishing

From the website root (including your existing photo):
```sh
python -m http.server 8080
```
Open http://localhost:8080. Verify all home navigation, featured project and project-detail links, mobile layout (320, 375, 768 and desktop), keyboard focus/skip link, reporting links, date/status warnings and email actions. Validate external links and publication status against your actual deployed project. Test new client pages and verify all intended data may be public. The previous Ticket 09 status script is not rewritten by this update.

Suggested issue: Restructure QA Portfolio for Multi-Repository Projects and Client Case Studies
Suggested PR: Redesign Client-Focused Portfolio and Expand Multi-Framework Project Navigation
Label: portfolio
