"use client";
import { useEffect, useState } from "react";
import { fetchProject, fetchProjects, fetchMentors, findMentor } from "./api";
import "./ProjectDetail.css";

const SITE = "https://www.k12hunar.com";
const abs = (u) => (!u ? "" : /^https?:/.test(u) ? u : SITE + u);
const money = (n) => (n == null ? "" : "₹" + Number(n).toLocaleString("en-IN"));

const Tick = () => (
  <svg className="tick" viewBox="0 0 20 20" fill="currentColor" aria-label="Verified">
    <path fillRule="evenodd" clipRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.7-9.3a1 1 0 00-1.4-1.4L9 10.6 7.7 9.3a1 1 0 10-1.4 1.4l2 2a1 1 0 001.4 0l4-4z" />
  </svg>
);
const Check = () => (
  <svg viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" clipRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7 7a1 1 0 01-1.4 0l-3-3a1 1 0 111.4-1.4L9 11.6l6.3-6.3a1 1 0 011.4 0z" /></svg>
);

/* The API sends "overview" as plain text. Split it into headings, paragraphs,
   lists, a week-by-week timeline and the note. React escapes all text. */
const WEEK = /^[•\-\s]*Week\s*(\d+)\s*[—–-]\s*([^:]+):\s*(.*)$/i;
const BULLET = /^\s*[•\-]\s+(.*)$/;

function parseOverview(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.replace(/\t/g, " ").trimEnd());
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i].trim();
    if (!l) { i++; continue; }
    if (WEEK.test(l)) {
      const items = [];
      while (i < lines.length && WEEK.test(lines[i].trim())) {
        const m = lines[i].trim().match(WEEK);
        items.push({ week: m[1], title: m[2].trim(), text: m[3] });
        i++;
      }
      blocks.push({ type: "plan", items });
      continue;
    }
    if (BULLET.test(l)) {
      const items = [];
      while (i < lines.length && BULLET.test(lines[i]) && !WEEK.test(lines[i].trim())) {
        items.push(lines[i].match(BULLET)[1]);
        i++;
      }
      blocks.push({ type: "list", items });
      continue;
    }
    if (/^important note:?$/i.test(l)) {
      const rest = [];
      i++;
      while (i < lines.length && lines[i].trim()) { rest.push(lines[i].trim()); i++; }
      blocks.push({ type: "note", text: rest.join(" ") });
      continue;
    }
    const next = lines[i + 1];
    const heading =
      l.length < 70 && !/[.]$/.test(l) &&
      (/[:?]$/.test(l) || (/^[A-Z0-9]/.test(l) && next && next.trim() && l.split(" ").length < 9 && !/[,;]/.test(l)));
    blocks.push(heading ? { type: "h", text: l.replace(/:$/, "") } : { type: "p", text: l });
    i++;
  }
  return blocks;
}

function Overview({ text }) {
  return parseOverview(text).map((b, k) => {
    if (b.type === "h") return <h3 key={k}>{b.text}</h3>;
    if (b.type === "p") return <p key={k}>{b.text}</p>;
    if (b.type === "list") return <ul key={k} className="plain">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>;
    if (b.type === "note") return <p key={k} className="note"><b>Important note.</b> {b.text}</p>;
    return (
      <ol key={k} className="plan">
        {b.items.map((w) => (
          <li key={w.week}><small>Week {w.week}</small><b>{w.title}</b><span>{w.text}</span></li>
        ))}
      </ol>
    );
  });
}

function Mentor({ project, mentor }) {
  const [open, setOpen] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const name = mentor?.name || project.mentorName || project.createdByName || "";
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const place = [mentor?.city, mentor?.state].map((s) => (s || "").trim()).filter(Boolean).join(", ");
  const exp = (mentor?.experience || "").replace(/experiance/i, "experience");
  const tags = [...new Set([mentor?.skillsExpertise, mentor?.interests, mentor?.studentHelpAreas]
    .flatMap((s) => String(s || "").split(/[,;\n]/)).map((s) => s.trim()).filter(Boolean))];
  const shownTags = open ? tags : tags.slice(0, 6);

  return (
    <aside className="mentor" aria-label="Mentor">
      <div className="m-label">Mentored by</div>
      <div className="m-top">
        <div className="avatar">
          {mentor?.profileImageUrl && imgOk
            ? <img src={abs(mentor.profileImageUrl)} alt={name} onError={() => setImgOk(false)} />
            : initials}
        </div>
        <div className="m-name">{name} {project.mentorVerified && <Tick />}</div>
      </div>
      <ul className="m-facts">
        {mentor?.qualification && <li>{mentor.qualification}</li>}
        {exp && <li>{exp}</li>}
        {place && <li>{place}</li>}
      </ul>
      {mentor?.aboutUs && <p className={"m-about" + (open ? " open" : "")}>{mentor.aboutUs}</p>}
      {shownTags.length > 0 && <ul className="tags">{shownTags.map((t) => <li key={t}>{t}</li>)}</ul>}
      {(mentor?.aboutUs || tags.length > 6) && (
        <button className="more" type="button" onClick={() => setOpen(!open)}>{open ? "Show less" : "Read more"}</button>
      )}
    </aside>
  );
}

function List({ items }) {
  return <ul className="ticks">{(items || []).map((t, i) => <li key={i}><Check /><span>{t}</span></li>)}</ul>;
}

function Cards({ projects, mentors, currentId, getHref, onSelect }) {
  const others = projects.filter((x) => String(x.id) !== String(currentId));
  if (!others.length) return null;
  return (
    <section className="more-projects" aria-label="All available projects">
      <h2>All available projects</h2>
      <p className="sub">Pick a project that matches your goals.</p>
      <ul className="cards">
        {others.map((x) => {
          const m = findMentor(mentors, x);
          const name = m?.name || x.mentorName || x.createdByName || "";
          const seats = x.seatsLeft > 0 ? `${x.seatsLeft} seats` : x.seatsAvailable ? `${x.seatsAvailable} seats` : "-";
          return (
            <li key={x.id}>
              <a
                className="pcard"
                href={getHref(x)}
                onClick={(e) => {
                  // plain click opens the project here; ctrl/cmd/middle click still opens a new tab
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onSelect(x);
                }}
              >
                <div className="pc-meta"><span className="pill">{x.formatLabel}</span><span>{x.level}</span></div>
                <div className="pc-cat">{x.category}</div>
                <h3>{x.title}</h3>
                <div className="pc-by">Mentored by <b>{name}</b></div>
                <dl>
                  <div><dt>Duration</dt><dd>{x.durationLabel || "-"}</dd></div>
                  <div><dt>Apply by</dt><dd>{x.applyByLabel || "-"}</dd></div>
                  <div><dt>Commitment</dt><dd>{x.commitmentLabel || "-"}</dd></div>
                  <div><dt>Available</dt><dd>{seats}</dd></div>
                </dl>
                <span className="pc-go">View &amp; apply</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* onBack / applyHref / getHref / onSelect let the host app plug in its own routing */
export default function ProjectDetail({ id: initialId, applyHref, onBack, getHref = (x) => `/mentors/projects/${x.id}`, onSelect }) {
  const [id, setId] = useState(initialId);
  const [shared, setShared] = useState({ mentors: [], projects: [] });
  const [project, setProject] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");

  // mentors and the project list load once
  useEffect(() => {
    let alive = true;
    Promise.all([fetchMentors().catch(() => []), fetchProjects().catch(() => [])]).then(([mentors, projects]) => {
      if (alive) setShared({ mentors, projects: Array.isArray(projects) ? projects : projects?.projects ?? [] });
    });
    return () => { alive = false; };
  }, []);

  // the open project loads whenever the id changes
  useEffect(() => {
    let alive = true;
    setError("");
    fetchProject(id)
      .then((p) => alive && setProject(p))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [id]);

  useEffect(() => setId(initialId), [initialId]);

  const open = (x) => {
    setProject(x);            // the list already has the details, so show them straight away
    setId(x.id);
    setTab("overview");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (onSelect) onSelect(x);
  };

  if (!project && !error) return <div className="k12d"><div className="wrap state">Loading…</div></div>;
  if (!project) return <div className="k12d"><div className="wrap state">Could not load this project ({error}).</div></div>;

  const p = project;
  const mentor = findMentor(shared.mentors, p);
  const dur = String(p.durationLabel || "").match(/^\s*(\d+)\s*([a-z]+)/i);
  const valid = p.feeValidTillLabel && (/^valid/i.test(p.feeValidTillLabel) ? p.feeValidTillLabel : `Valid till ${p.feeValidTillLabel}`);
  // the API says "Online" or "Online Classes"; the sentence adds "classes" itself
  const format = String(p.formatLabel || "").replace(/\s*classes$/i, "").toLowerCase();
  const tabs = [["overview", "Overview"], ["learn", "What you'll learn"], ["elig", "Eligibility"]];

  return (
    <div className="k12d">
      <div className="wrap">
        <a className="back" href={SITE + "/mentors/explore"} onClick={onBack}>← Back to projects</a>

        <header className="head">
          <div>
            <div className="meta"><span className="pill">{p.formatLabel}</span><span className="cat">{p.category}</span>{p.level && <span>{p.level}</span>}</div>
            <h1>{p.title}</h1>
            <p className="lead">{p.shortDescription}</p>
          </div>
          <Mentor key={p.id} project={p} mentor={mentor} />
        </header>

        <section className="strip" aria-label="Project details">
          <div className="cell c-dur">
            <div className="dur">
              <strong>{dur ? dur[1] : p.durationLabel}</strong>
              <p>{dur ? `${dur[2].toLowerCase()} ` : ""}{format} classes with career support</p>
            </div>
          </div>
          <div className="cell c-batch">
            <small>Batch starts</small>
            <b>{p.batchStartsLabel || "-"}</b>
            {p.batchHoursLabel && <span>{p.batchHoursLabel}</span>}
            {p.commitmentLabel && p.commitmentLabel !== p.batchHoursLabel && <span>{p.commitmentLabel}</span>}
          </div>
          <div className="cell c-fee">
            <small>Fee starting from</small>
            <b>{money(p.feeInr)}{p.mrpInr ? <s className="mrp">{money(p.mrpInr)}</s> : null}</b>
            {p.discountLabel && <span>{p.discountLabel}</span>}
            {valid && <span>{valid}</span>}
          </div>
          <div className="cell apply">
            <a className="btn" href={applyHref || `${SITE}/mentors/projects/${p.id}`}>Apply now</a>
            <span>{p.seatsLeft ?? 0} Seats left</span>
            {p.applyByLabel && <span>Apply by {p.applyByLabel}</span>}
            {p.enrolledCount > 0 && <span>{p.enrolledCount} enrolled</span>}
          </div>
        </section>
      </div>

      <nav className="tabs" role="tablist">
        <div className="wrap">
          {tabs.map(([k, label]) => (
            <button key={k} className="tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>
      </nav>

      <div className="wrap">
        <div className="panel">
          {tab === "overview" && (
            <>
              <h2>Project overview</h2>
              <Overview text={p.overview} />
              {p.highlights?.length > 0 && (<><h3>Key highlights</h3><List items={p.highlights} /></>)}
              {p.guidebookDocumentUrl && <p className="guide"><a href={abs(p.guidebookDocumentUrl)} target="_blank" rel="noreferrer">Guidebook</a></p>}
            </>
          )}
          {tab === "learn" && (<><h2>What you'll learn</h2><List items={p.learningOutcomes} /></>)}
          {tab === "elig" && (<><h2>Eligibility</h2><List items={p.eligibility} /></>)}
        </div>
        <Cards projects={shared.projects} mentors={shared.mentors} currentId={p.id} getHref={getHref} onSelect={open} />
      </div>
    </div>
  );
}
