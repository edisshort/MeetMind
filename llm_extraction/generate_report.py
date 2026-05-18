"""
MeetMind AI - HTML Report Generator
Premium editorial design — Linear / Notion / Stripe aesthetic
"""

import json
import argparse
import webbrowser
from pathlib import Path
from datetime import datetime


def priority_cfg(p):
    return {
        "high":   ("#b91c1c", "#fafafa"),
        "medium": ("#92400e", "#fafafa"),
        "low":    ("#166534", "#fafafa"),
    }.get(p.lower(), ("#374151", "#fafafa"))

def sentiment_cfg(s):
    return {
        "positive": ("#2563eb", "#eff6ff"),
        "neutral":  ("#6b7280", "#f9fafb"),
        "negative": ("#9f1239", "#fff1f2"),
    }.get(s.lower(), ("#6b7280", "#f9fafb"))


def build_html(data: dict) -> str:
    summary        = data.get("summary", "No summary available.")
    topics         = data.get("topics_discussed", [])
    decisions      = data.get("key_decisions", [])
    action_items   = data.get("action_items", [])
    sentiments     = data.get("sentiment_per_speaker", [])
    contradictions = data.get("contradictions", [])
    meta           = data.get("metadata", {})
    meeting_date   = meta.get("meeting_date", datetime.today().strftime("%Y-%m-%d"))
    speakers_count = meta.get("total_speakers", "—")
    model          = meta.get("model_used", "—")
    generated_at   = datetime.now().strftime("%B %d, %Y")

    try:
        dt = datetime.strptime(meeting_date, "%Y-%m-%d")
        meeting_date_fmt = dt.strftime("%B %d, %Y")
        meeting_day = dt.strftime("%A")
    except:
        meeting_date_fmt = meeting_date
        meeting_day = ""

    n_tasks  = len(action_items)
    n_high   = sum(1 for i in action_items if i.get("priority","").lower() == "high")
    n_contra = len(contradictions)

    # ── SVG icons (monochrome) ────────────────────────────────────────────────
    icon_dot    = '<svg width="6" height="6" viewBox="0 0 6 6" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="3" cy="3" r="3" fill="currentColor"/></svg>'
    icon_check  = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2.5 7L5.5 10L11.5 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    icon_user   = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="6" cy="4" r="2.5" stroke="currentColor" stroke-width="1.2"/><path d="M1.5 10.5C1.5 8.567 3.567 7 6 7C8.433 7 10.5 8.567 10.5 10.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>'
    icon_cal    = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="2" width="10" height="9" rx="1.5" stroke="currentColor" stroke-width="1.2"/><path d="M1 5h10" stroke="currentColor" stroke-width="1.2"/><path d="M4 1v2M8 1v2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>'

    # ── Stats ─────────────────────────────────────────────────────────────────
    stats_html = f"""
    <div class="stats-row">
      <div class="stat-item">
        <span class="stat-val">{n_tasks}</span>
        <span class="stat-key">action items</span>
      </div>
      <span class="stat-sep"></span>
      <div class="stat-item">
        <span class="stat-val">{n_high}</span>
        <span class="stat-key">high priority</span>
      </div>
      <span class="stat-sep"></span>
      <div class="stat-item">
        <span class="stat-val">{len(decisions)}</span>
        <span class="stat-key">decisions</span>
      </div>
      <span class="stat-sep"></span>
      <div class="stat-item">
        <span class="stat-val">{speakers_count}</span>
        <span class="stat-key">speakers</span>
      </div>
      <span class="stat-sep"></span>
      <div class="stat-item">
        <span class="stat-val">{n_contra}</span>
        <span class="stat-key">contradictions</span>
      </div>
    </div>"""

    # ── Topics ────────────────────────────────────────────────────────────────
    topic_pills = "".join(f'<span class="topic-pill">{t}</span>' for t in topics)

    # ── Decisions ─────────────────────────────────────────────────────────────
    decision_rows = ""
    for d in decisions:
        decision_rows += f"""
        <div class="decision-row">
          <span class="check-icon">{icon_check}</span>
          <div class="decision-body">
            <span class="decision-text">{d.get("decision","")}</span>
            <span class="decision-by">{d.get("decided_by","Team")}</span>
          </div>
        </div>"""

    # ── Action items ──────────────────────────────────────────────────────────
    action_cards = ""
    for item in action_items:
        p = item.get("priority","medium")
        clr, _ = priority_cfg(p)
        deadline = item.get("deadline_iso") or item.get("deadline_text") or "TBD"
        assignee = item.get("assignee","Unassigned")
        action_cards += f"""
        <div class="task-card">
          <div class="task-priority-line" style="background:{clr}"></div>
          <div class="task-inner">
            <div class="task-title">{item.get("task","")}</div>
            <div class="task-meta">
              <span class="task-meta-item">{icon_user}&nbsp;{assignee}</span>
              <span class="task-meta-item">{icon_cal}&nbsp;{deadline}</span>
            </div>
            <span class="priority-label" style="color:{clr}">{p}</span>
          </div>
        </div>"""

    # ── Sentiment ─────────────────────────────────────────────────────────────
    sentiment_rows = ""
    for s in sentiments:
        score     = s.get("score", 0.5)
        pct       = int(score * 100)
        sentiment = s.get("sentiment", "neutral")
        clr, _    = sentiment_cfg(sentiment)
        name      = s.get("speaker","?")
        sentiment_rows += f"""
        <div class="sent-row">
          <div class="sent-name">{name}</div>
          <div class="bar-track">
            <div class="bar-fill" style="background:{clr}" data-width="{pct}"></div>
          </div>
          <div class="sent-right">
            <span class="sent-label">{sentiment}</span>
            <span class="sent-score">{score:.0%}</span>
          </div>
        </div>"""

    # ── Contradictions ────────────────────────────────────────────────────────
    contra_html = ""
    if contradictions:
        items_html = ""
        for c in contradictions:
            resolved = c.get("resolved", False)
            status_clr = "#166534" if resolved else "#9f1239"
            status_txt = "Resolved" if resolved else "Unresolved"
            items_html += f"""
            <div class="contra-card">
              <div class="contra-head">
                <span class="contra-topic">{c.get("topic","").title()}</span>
                <span class="contra-status" style="color:{status_clr}">{icon_dot}&nbsp;{status_txt}</span>
              </div>
              <div class="contra-claims">
                <div class="claim">
                  <div class="claim-label">Statement A</div>
                  <div class="claim-text">{c.get("statement_1","")}</div>
                </div>
                <div class="claim">
                  <div class="claim-label">Statement B</div>
                  <div class="claim-text">{c.get("statement_2","")}</div>
                </div>
              </div>
              {"<div class='resolution'>" + c.get('resolution','') + "</div>" if c.get("resolution") else ""}
            </div>"""
        contra_html = f"""
        <section>
          <div class="section-label">Contradictions &amp; Risks</div>
          {items_html}
        </section>"""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Meeting Report &mdash; {meeting_date_fmt}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;450;500;600;700&display=swap');

  :root {{
    --bg:        #edecd0;
    --surface:   #ffffff;
    --border:    #e7e5e4;
    --border-lt: #f0efed;
    --text:      #0f172a;
    --sub:       #78716c;
    --muted:     #a8a29e;
    --accent:    #2563eb;
    --accent-lt: #eff6ff;
    --radius:    10px;
    --shadow:    0 1px 2px rgba(0,0,0,0.04), 0 1px 4px rgba(0,0,0,0.03);
  }}

  *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}

  body {{
    font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif;
    background: var(--bg);
    color: var(--text);
    font-size: 14px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }}

  /* ── Header ─────────────────────────────────────────────────────── */
  header {{
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding: 0 2.5rem;
  }}
  .header-inner {{
    max-width: 880px;
    margin: 0 auto;
    padding: 2.5rem 0 0;
  }}
  .header-eyebrow {{
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 0.5rem;
  }}
  .header-title {{
    font-size: 1.75rem;
    font-weight: 650;
    color: var(--text);
    letter-spacing: -0.03em;
    line-height: 1.2;
    margin-bottom: 0.5rem;
  }}
  .header-subtitle {{
    font-size: 0.88rem;
    color: var(--sub);
    display: flex;
    align-items: center;
    gap: 1.25rem;
    flex-wrap: wrap;
    margin-bottom: 2rem;
  }}
  .header-subtitle span {{ display: flex; align-items: center; gap: 0.35rem; }}

  /* ── Stats ──────────────────────────────────────────────────────── */
  .stats-row {{
    display: flex;
    align-items: center;
    gap: 0;
    border-top: 1px solid var(--border-lt);
    padding: 1rem 0;
    flex-wrap: wrap;
  }}
  .stat-item {{
    display: flex;
    flex-direction: column;
    padding: 0 2rem 0 0;
    gap: 1px;
  }}
  .stat-item:first-child {{ padding-left: 0; }}
  .stat-val {{
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--text);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }}
  .stat-key {{
    font-size: 0.72rem;
    color: var(--muted);
    text-transform: lowercase;
  }}
  .stat-sep {{
    width: 1px;
    height: 28px;
    background: var(--border);
    margin: 0 2rem 0 0;
    flex-shrink: 0;
  }}

  /* ── Main ───────────────────────────────────────────────────────── */
  main {{
    max-width: 880px;
    margin: 0 auto;
    padding: 3rem 2.5rem;
    display: flex;
    flex-direction: column;
    gap: 3rem;
  }}

  section {{ display: flex; flex-direction: column; gap: 1rem; }}

  .section-label {{
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--muted);
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--border-lt);
  }}

  /* ── Summary ────────────────────────────────────────────────────── */
  .summary-text {{
    font-size: 0.95rem;
    color: #374151;
    line-height: 1.8;
    font-weight: 400;
  }}

  /* ── Topics ─────────────────────────────────────────────────────── */
  .topics-wrap {{ display: flex; flex-wrap: wrap; gap: 0.4rem; }}
  .topic-pill {{
    display: inline-block;
    background: var(--surface);
    border: 1px solid var(--border);
    color: #44403c;
    border-radius: 6px;
    padding: 0.3rem 0.75rem;
    font-size: 0.8rem;
    font-weight: 450;
  }}

  /* ── Decisions ──────────────────────────────────────────────────── */
  .decisions-list {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
  }}
  .decision-row {{
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--border-lt);
  }}
  .decision-row:last-child {{ border-bottom: none; }}
  .check-icon {{
    color: #16a34a;
    margin-top: 2px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
  }}
  .decision-body {{ display: flex; flex-direction: column; gap: 2px; }}
  .decision-text {{ font-size: 0.88rem; font-weight: 500; color: var(--text); }}
  .decision-by   {{ font-size: 0.78rem; color: var(--muted); }}

  /* ── Action items ───────────────────────────────────────────────── */
  .task-grid {{
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px,1fr));
    gap: 0.75rem;
  }}
  .task-card {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: box-shadow 0.15s;
  }}
  .task-card:hover {{ box-shadow: 0 2px 8px rgba(0,0,0,0.07); }}
  .task-priority-line {{ height: 3px; flex-shrink: 0; }}
  .task-inner {{ padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: 0.75rem; }}
  .task-title {{ font-size: 0.88rem; font-weight: 500; color: var(--text); line-height: 1.45; }}
  .task-meta {{ display: flex; flex-direction: column; gap: 0.3rem; }}
  .task-meta-item {{
    display: flex; align-items: center; gap: 0.4rem;
    font-size: 0.78rem; color: var(--sub);
  }}
  .task-meta-item svg {{ flex-shrink: 0; }}
  .priority-label {{
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-top: auto;
    align-self: flex-start;
  }}

  /* ── Sentiment ──────────────────────────────────────────────────── */
  .sentiment-list {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }}
  .sent-row {{ display: flex; align-items: center; gap: 1rem; }}
  .sent-name {{
    font-size: 0.83rem;
    font-weight: 500;
    color: var(--text);
    width: 100px;
    flex-shrink: 0;
  }}
  .bar-track {{
    flex: 1;
    height: 5px;
    background: #f0efed;
    border-radius: 10px;
    overflow: hidden;
  }}
  .bar-fill {{ height: 100%; border-radius: 10px; width: 0; transition: width 1.1s cubic-bezier(.4,0,.2,1); }}
  .sent-right {{
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 1px;
    width: 80px;
    flex-shrink: 0;
  }}
  .sent-label {{ font-size: 0.78rem; color: var(--sub); text-transform: capitalize; }}
  .sent-score {{ font-size: 0.72rem; color: var(--muted); font-variant-numeric: tabular-nums; }}

  /* ── Contradictions ─────────────────────────────────────────────── */
  .contra-card {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }}
  .contra-head {{
    display: flex;
    align-items: center;
    justify-content: space-between;
  }}
  .contra-topic {{ font-size: 0.88rem; font-weight: 600; color: var(--text); }}
  .contra-status {{
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.75rem;
    font-weight: 500;
  }}
  .contra-claims {{ display: flex; gap: 1rem; flex-wrap: wrap; }}
  .claim {{ flex: 1; min-width: 200px; }}
  .claim-label {{
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 0.35rem;
  }}
  .claim-text {{ font-size: 0.84rem; color: #44403c; line-height: 1.55; }}
  .resolution {{
    font-size: 0.82rem;
    color: #166534;
    padding-top: 0.75rem;
    border-top: 1px solid var(--border-lt);
  }}

  /* ── Footer ─────────────────────────────────────────────────────── */
  footer {{
    background: var(--surface);
    border-top: 1px solid var(--border);
    padding: 1.25rem 2.5rem;
  }}
  .footer-inner {{
    max-width: 880px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
  }}
  .footer-brand {{ font-size: 0.8rem; font-weight: 600; color: var(--sub); }}
  .footer-meta  {{ font-size: 0.78rem; color: var(--muted); }}

  @media (max-width: 600px) {{
    header, main {{ padding-left: 1.25rem; padding-right: 1.25rem; }}
    .stat-item {{ padding-right: 1.25rem; }}
    .stat-sep  {{ margin-right: 1.25rem; }}
    .sent-row  {{ flex-wrap: wrap; }}
    .contra-claims {{ flex-direction: column; }}
  }}
</style>
</head>
<body>

<header>
  <div class="header-inner">
    <div class="header-eyebrow">Meeting Intelligence Report</div>
    <h1 class="header-title">Sprint Review &amp; Planning</h1>
    <div class="header-subtitle">
      <span>
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="1" y="2" width="11" height="10" rx="1.5" stroke="#78716c" stroke-width="1.2"/><path d="M1 5.5h11" stroke="#78716c" stroke-width="1.2"/><path d="M4.5 1v2M8.5 1v2" stroke="#78716c" stroke-width="1.2" stroke-linecap="round"/></svg>
        {meeting_day}, {meeting_date_fmt}
      </span>
      <span>
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><circle cx="6.5" cy="5" r="3" stroke="#78716c" stroke-width="1.2"/><path d="M1.5 11.5C1.5 9.3 3.8 7.5 6.5 7.5S11.5 9.3 11.5 11.5" stroke="#78716c" stroke-width="1.2" stroke-linecap="round"/></svg>
        {speakers_count} participants
      </span>
      <span>
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M6.5 1.5v2M6.5 9.5v2M1.5 6.5h2M9.5 6.5h2" stroke="#78716c" stroke-width="1.2" stroke-linecap="round"/><circle cx="6.5" cy="6.5" r="2.5" stroke="#78716c" stroke-width="1.2"/></svg>
        {model}
      </span>
    </div>
    {stats_html}
  </div>
</header>

<main>

  <section>
    <div class="section-label">Executive Summary</div>
    <p class="summary-text">{summary}</p>
  </section>

  <section>
    <div class="section-label">Topics Discussed</div>
    <div class="topics-wrap">{topic_pills}</div>
  </section>

  <section>
    <div class="section-label">Key Decisions</div>
    <div class="decisions-list">
      {decision_rows if decision_rows else '<div style="padding:1rem 1.25rem;color:#a8a29e;font-size:.85rem">No decisions recorded.</div>'}
    </div>
  </section>

  <section>
    <div class="section-label">Action Items</div>
    <div class="task-grid">
      {action_cards if action_cards else '<div style="color:#a8a29e;font-size:.85rem">No action items detected.</div>'}
    </div>
  </section>

  <section>
    <div class="section-label">Sentiment Analysis</div>
    <div class="sentiment-list">
      {sentiment_rows if sentiment_rows else '<div style="color:#a8a29e;font-size:.85rem">No sentiment data.</div>'}
    </div>
  </section>

  {contra_html}

</main>

<footer>
  <div class="footer-inner">
    <span class="footer-brand">MeetMind AI</span>
    <span class="footer-meta">Generated {generated_at} &nbsp;&middot;&nbsp; Shah &amp; Anchor Kutchhi Engineering College</span>
  </div>
</footer>

<script>
  window.addEventListener('load', () => {{
    document.querySelectorAll('.bar-fill').forEach(bar => {{
      const w = bar.getAttribute('data-width');
      if (w) setTimeout(() => bar.style.width = w + '%', 300);
    }});
  }});
</script>
</body>
</html>"""


def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - HTML Report Generator")
    parser.add_argument("--input",  "-i", default="meetmind_output.json")
    parser.add_argument("--output", "-o", default="meetmind_report.html")
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()

    p = Path(args.input)
    if not p.exists():
        print(f"\nERROR: {args.input} not found.")
        print("Run first:  python pipeline.py --audio meeting.mp3\n")
        return

    with open(p, encoding="utf-8") as f:
        data = json.load(f)

    html = build_html(data)

    out = Path(args.output)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"\nReport -> {out}")
    if not args.no_open:
        webbrowser.open(out.resolve().as_uri())
        print("Opening in browser...")


if __name__ == "__main__":
    main()
