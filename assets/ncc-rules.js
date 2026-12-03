/* NCC shared rules (2026-11-12): which product fits a caller, and what to warn about.
   ONE copy of the "Do I need a DSS?" logic, used by NCC Office's intake (index.html) and, next, by the website's
   Obligation Check (crowleyconsulting.ca). No prices here and no page code: prices come from pricebook.js when a page passes it in.
   Ground rules (Noah):
   - OHSA s.30 applies before EVERY project, whatever the building's age. Age never decides WHETHER a DSS is needed;
     it decides how big the job is (1990+ = fewer suspect materials = smaller sample estimate = lower quote).
   - The trigger decides the scope (whole building vs the work area), not the age.
   - Never say "not required". Material wording (2026-11-13; non-suspect rule 2026-11-25, decision 81): lab results under the asbestos threshold
     are "none detected"; "non-suspect" only for a material that cannot contain asbestos, or a documented asbestos-free product, never because
     it looks new. Never word any result as the absence of asbestos.
   - Clearance air testing is sold to abatement contractors (PB-2026.11g); the fee never depends on the result.
   - Lab: results come back in the lab's turnaround from receipt and a renovation-scope survey takes its Guide turnaround start to finish.
     Rush is a paid option at double the sample price (pb.rush.days business days). All numbers come from the price list the page
     passes in (schema 2: pb.labDays, pb.dss.reno.days, pb.rush.days): none are typed here.
   - R-2026.12a (2026-12-03, decision 136): the Bulk Material Sampling hint no longer promises a Type 1/2/3 classification (letter with results and photos).
   - R-2026.11j (2026-11-25, decision 81): the wording hint no longer says "judged by sight".
   - R-2026.11i (2026-11-24, PB-2026.11g, decision 64): products are reno | full | predemo | bulk. Retired: programs, Pass, member rates, limited sampling visit, DSS update and asbestos building survey.
   window.NCC_RULES = { version, TRIGGERS, ROLES, USES, REPORTS, AREAS, SCALES, SEGMENT, era, cls, bizDaysUntil, route, fromIntake, recommend, flags, summary } */
(function (root) {
  "use strict";
  const version = "R-2026.12a";

  const TRIGGERS = [
    ["reno", "Renovation or repairs"], ["demo", "Demolition"], ["claim", "Insurance claim / restoration (fire, flood, mould)"],
    ["tender", "Tender or project documents"], ["sale", "Selling, buying or refinancing"], ["concern", "Damaged material or exposure worry"],
    ["know", "Wants to know what's in the building"], ["other", "Something else"]];
  const ROLES = [
    ["owner", "Building owner"], ["pm", "Property or facility manager"], ["restoration", "Restoration contractor"], ["gc", "General contractor / renovator"],
    ["trade", "Trade (electrician, plumber, HVAC...)"], ["abatement", "Abatement contractor"], ["homeowner", "Homeowner"], ["other", "Other"]];
  const USES = [["house", "House (single-family)"], ["multi", "Multi-unit residential"], ["commercial", "Office / retail / commercial"], ["industrial", "Industrial"], ["institutional", "School / hospital / institutional"], ["other", "Other"]];
  const REPORTS = [["none", "No report"], ["current", "Yes, current and covers this work"], ["old", "Yes, but old or out of date"], ["partial", "Yes, but it doesn't cover this work"], ["unsure", "Not sure"]];
  const AREAS = [["kitchen", "Kitchen"], ["bath", "Bathroom"], ["basement", "Basement"], ["flooring", "Flooring"], ["walls", "Walls / ceilings"], ["roof", "Roof"], ["mech", "Boiler / pipes / ducts"], ["exterior", "Windows / exterior"], ["whole", "Whole building"], ["demo", "Demolition"]];
  /* Customer type in NCC Office for each caller role */
  const SEGMENT = { owner: "building", pm: "building", restoration: "contractor", gc: "contractor", trade: "contractor", abatement: "abatement", homeowner: "homeowner" };
  const CONTRACTOR = new Set(["restoration", "gc", "trade", "abatement"]);

  /* Building age bucket from a year or a choice: "old" (before 1990), "new" (1990 or later), "" (not sure) */
  function era(built) {
    const s = String(built == null ? "" : built).trim().toLowerCase();
    if (s === "pre1990" || s === "old") return "old";
    if (s === "1990+" || s === "post1990" || s === "new") return "new";
    const y = parseInt(s, 10);
    if (/^\d{4}$/.test(s) && y > 1800) return y < 1990 ? "old" : "new";
    return "";
  }
  /* Building class from floor area in m², using the price list's class boundaries when given */
  function cls(m2, pb) {
    const a = Number(m2); if (!isFinite(a) || a <= 0) return "";
    const C = (pb && pb.classes) || { A: { m2: 465 }, B: { m2: 2323 }, C: { m2: 9290 } };
    return a <= C.A.m2 ? "A" : a <= C.B.m2 ? "B" : a <= C.C.m2 ? "C" : "D";
  }
  /* Business days from today to a YYYY-MM-DD date (weekends skipped; holidays ignored). null when no date. */
  function bizDaysUntil(date, today) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(date || ""))) return null;
    const t = today ? new Date(String(today).slice(0, 10) + "T12:00:00") : new Date(new Date().toDateString() + " 12:00");
    const d = new Date(String(date).slice(0, 10) + "T12:00:00");
    if (d <= t) return 0;
    let n = 0; const x = new Date(t);
    while (x < d) { x.setDate(x.getDate() + 1); const w = x.getDay(); if (w !== 0 && w !== 6) n++; }
    return n;
  }

  const isHouse = (a) => a.role === "homeowner" || a.use === "house";
  const isDemo = (a) => a.trigger === "demo" || (a.areas || []).includes("demo");
  const MATERIAL_AREAS = new Set(["kitchen", "bath", "basement", "flooring", "walls", "roof", "mech", "exterior"]);
  const SCALES = [["minor", "Small job: a repair or a few materials"], ["major", "Major renovation: gutting or reconfiguring"]];

  /* THE routing both surfaces share (moved here from the website's Obligation Check, R-2026.11b; same results for all 672 website answer sets).
     p = { use ("house" = single-family), era: "old" | "new" | "" (not sure), work: "demo" | "major" | "minor" | "due" | "know",
           disturb: materials the work disturbs (any keys), plus "none" (won't open materials) and/or "unsure", report: "none" | "current" | "old" | "unsure" }
     Returns { level, key }: level 1 = survey needed, 2 = targeted check or review, 3 = may already be covered / should be simple,
     "survey" = not a project yet (purchase or general question). key = bulk | reno | full | predemo, or null (no product yet). */
  function route(p) {
    const d = p.disturb || [], work = p.work, real = d.filter((x) => x !== "none" && x !== "unsure");
    if (work === "due" || work === "know") return { level: "survey", key: "full" };
    const unsure = p.era === "" || p.report === "unsure" || d.includes("unsure");
    const opens = work === "demo" || work === "major" || real.length > 0;
    const old = p.era !== "new", house = p.use === "house";
    let level, key;
    if (work === "demo" && p.report !== "current") level = 1;
    else if (old && opens && (p.report === "none" || p.report === "unsure")) level = 1;
    else if (!unsure && work !== "demo" && (p.report === "current" || (p.era === "new" && d.includes("none")))) level = 3;
    else level = 2;
    if (work === "demo") key = "predemo";
    else if (level === 3) key = null;
    else if (house) key = "bulk"; /* A house: Bulk Material Sampling of the materials the work touches. Its letter is not the owner's s.30 list, so it is never SUGGESTED as a commercial project's list; it stays on sale for any building ("just test these materials"; see recommend()). */
    else key = "reno"; /* an old report that doesn't cover the work is replaced by a renovation-scope survey of the work area (the DSS update was retired in PB-2026.11g) */
    return { level, key };
  }
  /* Intake answers -> route() input */
  function fromIntake(a) {
    const areas = (a.areas || []).filter((x) => MATERIAL_AREAS.has(x));
    const work = isDemo(a) ? "demo" : a.trigger === "sale" ? "due" : a.trigger === "know" ? "know"
      : (a.areas || []).includes("whole") ? "major" : a.scale === "minor" ? "minor" : a.scale === "major" ? "major"
      : ["claim", "tender"].includes(a.trigger) ? "major" : a.trigger === "concern" ? "minor" : "major";
    const report = a.report === "current" ? "current" : a.report === "old" || a.report === "partial" ? "old" : a.report === "none" ? "none" : "unsure";
    return { use: isHouse(a) ? "house" : a.use, era: era(a.built), work, disturb: areas.length ? areas : (a.areas || []).length ? ["whole"] : ["unsure"], report };
  }

  /* The likely fit for the intake. a = { trigger, role, use, built, areaM2, report, areas[], scale, start, today }.
     Returns { key, name, cls, level, why, say, also, from }; key is a price-list report key or "review" / "simple" (no product yet). */
  function recommend(a, pb) {
    a = a || {};
    const names = (pb && pb.names) || { reno: "Renovation-scope DSS", full: "Full-building DSS", predemo: "Pre-demolition DSS", bulk: "Bulk Material Sampling", reassess: "Annual Asbestos Reassessment Program", clearance: "Clearance Air Testing", peer: "Peer Review" };
    const p = fromIntake(a), r = route(p), c = isHouse(a) ? "A" : cls(a.areaM2, pb), e = p.era;
    let key = r.key, why, say;
    if (key === "predemo") { why = "Demolition needs a destructive pre-demolition survey, even if there's a recent report."; say = "For demolition we do a destructive survey: we open up walls, floors and ceilings so nothing is missed."; }
    else if (key === null && a.report === "current") { key = "review"; why = "They say they have a current report that covers this work. Read it before selling anything."; say = "Send me a copy of your report. If it covers this work, you may not need much from us."; }
    else if (key === null) { key = "simple"; why = "Newer building and work that won't open up materials: likely a short list. The owner still needs one before work starts."; say = "This one should be simple, but the owner still needs the list before the contract is signed."; }
    else if (key === "bulk") { why = "A house renovation: test or presume each material the work touches (Bulk Material Sampling). Letter with results and photos; not a designated substance list. Homeowner pays."; say = "For a house, we only test the materials your renovation will disturb."; }
    else if (key === "full") { why = a.trigger === "sale" ? "A sale or refinance: a full-building DSS covers every designated substance for the buyer or lender." : "They want to know what's in the building: a full-building DSS answers it and becomes the list when work is planned."; say = "A survey tells you what's in the building and becomes your list when work is planned."; }
    else { why = a.report === "old" || a.report === "partial" ? "Their report is old or doesn't cover this work: a renovation-scope survey of the work area replaces it (OHSA s.30). Offer a peer review if they want the old report checked first." : a.trigger === "tender" ? "Tender documents need the designated substance list for the work (OHSA s.30)." : r.level === 1 ? "Nothing on file covers work that opens up this building: the work area needs sampling (OHSA s.30)." : "The work area needs a designated substance list before work starts (OHSA s.30)."; say = "We survey just the areas your project touches, and you get the report the contractor needs."; }
    if (e === "new" && !["review", "simple"].includes(key)) why += " Built 1990 or later: still needs it, but expect fewer suspect materials, so a smaller sample estimate.";
    const also = [];
    if (!isHouse(a) && ["reno", "simple"].includes(key)) also.push(`If they only want specific materials tested, not a project list: ${names.bulk}. Say plainly it isn't their designated substance list.`);
    if (a.trigger === "concern" || a.trigger === "claim") also.push(`Material already disturbed: the unexpected-find call-out (same or next business day, rush lab), and air sampling after a disturbance if they're worried about the air.`);
    if (a.role === "abatement") also.push(`Abatement contractor: ${names.clearance} is sold to them directly; the fee never depends on the result.`);
    if ((a.role === "owner" || a.role === "pm") && !isHouse(a)) also.push(`Later, once the report is delivered: the ${names.reassess} (mention it then, not on this call).`);
    if (key === "review") also.push(`If the report is older or doesn't match the building: a ${names.reno} of the work area, or a ${names.peer} if they want it checked first.`);
    if (key === "simple") also.push(`If they're unsure what the work touches: ${names.bulk}.`);
    const from = pb && pb.publicFrom && pb.publicFrom[key] != null ? pb.publicFrom[key] : null;
    const NM = { review: "Review their existing report", simple: "Likely a short list (confirm the scope)" };
    return { key, name: NM[key] || names[key], cls: c, level: r.level, scope: ["full", "predemo"].includes(key) ? "whole" : "project", era: e, why, say, also, from };
  }

  /* Warnings to raise on the call. Each { lvl: "act"|"warn"|"info", t, say } */
  function flags(a, pb) {
    a = a || {};
    const out = [], e = era(a.built), lab = pb && pb.labDays ? String(pb.labDays) : "the lab's turnaround",
      rd = pb && pb.dss && pb.dss.reno && pb.dss.reno.days, tp = rd ? (rd[0] === rd[1] ? `${rd[0]} business days` : `${rd[0]}-${rd[1]} business days`) : "several business days", bd = a.startWithin === "month" ? 15 : bizDaysUntil(a.start, a.today),
      rush = pb && pb.rush && pb.rush.days ? `${pb.rush.days[0]}-${pb.rush.days[1]}` : null;
    if (bd !== null && bd < 10) out.push({ lvl: "act", t: `Work starts in ${bd} business day${bd === 1 ? "" : "s"}. Results take ${tp} from the site visit (lab: ${lab} from receipt).${rush ? ` Rush, at double the sample price, gets lab results in ${rush} business days.` : ""}`, say: rush ? "Tell them now: standard results won't be ready before the start date. Rush costs double the sample price." : "Tell them now, before anything else: we can't have results before the start date." });
    else if (bd !== null && bd < 22) out.push({ lvl: "warn", t: `Work starts within a month. Book the site visit soon: results take ${tp}${rush ? `, or lab results in ${rush} business days with rush (double the sample price)` : ""}.`, say: "To be ready on time we should get in this week or next." });
    if (a.role === "abatement") out.push({ lvl: "info", t: "Abatement contractor: clearance air testing can be sold to them directly. Surveys are still addressed to the building owner.", say: "Our clearance fee doesn't depend on the result, and we report it as found." });
    if (isDemo(a) && (a.report === "current" || a.report === "old" || a.report === "partial")) out.push({ lvl: "warn", t: "Demolition with an existing report: it still needs a destructive pre-demolition survey.", say: "" });
    if (isDemo(a)) out.push({ lvl: "info", t: "Demolition samples use the demolition sample rate on the quote.", say: "" });
    if (a.trigger === "concern") out.push({ lvl: "act", t: "Damaged material or exposure worry: tell them not to disturb it and keep people away until it's sampled.", say: "Don't touch or clean it up yourselves. Keep people out of that area until we've sampled it." });
    if (e === "new") out.push({ lvl: "info", t: "Built 1990 or later: it STILL needs a DSS (OHSA s.30 has no age limit; asbestos products were legal until 2018; silica, lead and mercury still apply). Expect fewer suspect materials, so a lower quote.", say: "Newer buildings still need the survey, but there's usually less to sample, so it costs less." });
    else if (e === "old") out.push({ lvl: "info", t: "Built before 1990: expect asbestos-containing materials; presume until tested.", say: "" });
    else if (a.built !== undefined) out.push({ lvl: "info", t: "Building age unknown: ask them to find the year, or treat it as before 1990.", say: "" });
    if (a.payer && a.payer !== "caller") out.push({ lvl: "warn", t: "Someone else signs and pays. Get their name and email, and quote to them.", say: "Who should the quote go to?" });
    if (CONTRACTOR.has(a.role) && a.role !== "abatement") out.push({ lvl: "info", t: "The report is addressed to the building owner, with the contractor as requester. Get the owner's name.", say: "" });
    if (a.report === "unsure") out.push({ lvl: "info", t: "They're not sure about an existing report: ask the owner or property manager to check before you quote.", say: "" });
    out.push({ lvl: "info", t: "Wording: lab results under the asbestos threshold are \"none detected\"; \"non-suspect\" only for a material that can't contain asbestos or a documented asbestos-free product, never because it looks new. Never call a material clean.", say: "" });
    return out;
  }

  /* One-paragraph summary for the customer's history */
  function summary(a, rec, labelOf) {
    const L = (list, k) => ((list.find((x) => x[0] === k) || [])[1]) || "";
    const parts = [];
    parts.push(`Intake: ${L(TRIGGERS, a.trigger) || "reason not given"}${a.start ? `, work starts ${a.start}` : ""}.`);
    if (a.role) parts.push(`Caller: ${L(ROLES, a.role)}.`);
    if (a.address || a.built || a.areaM2) parts.push(`Building: ${[a.address, a.use ? L(USES, a.use) : "", a.built ? `built ${a.built}` : "", a.areaM2 ? `${Math.round(a.areaM2)} m²` : ""].filter(Boolean).join(", ")}.`);
    if (a.report) parts.push(`Existing report: ${L(REPORTS, a.report)}${a.reportBy || a.reportYear ? ` (${[a.reportBy, a.reportYear].filter(Boolean).join(", ")})` : ""}.`);
    if ((a.areas || []).length || a.scale) parts.push(`Work: ${[L(SCALES, a.scale), ...(a.areas || []).map((k) => L(AREAS, k))].filter(Boolean).join(", ")}.`);
    if (rec) parts.push(`Likely fit: ${rec.name}${rec.cls ? ` (Class ${rec.cls})` : ""}.`);
    return parts.join(" ");
  }

  root.NCC_RULES = { version, TRIGGERS, ROLES, USES, REPORTS, AREAS, SCALES, SEGMENT, era, cls, bizDaysUntil, route, fromIntake, recommend, flags, summary };
})(typeof window !== "undefined" ? window : globalThis);
