"use client";

import { useEffect, useRef } from "react";
import { gsap } from "../../lib/gsap";
import { revealClip } from "../../lib/reveal";
import type { PublicAchievement } from "../../lib/types";

interface AchievementsSectionProps {
  achievements: PublicAchievement[];
}

/**
 * 04 · ACHIEVEMENTS — credentials, awards and milestones rendered as a
 * hairline proof grid. Renders nothing until at least one real achievement
 * is published in the CMS.
 */
export function AchievementsSection({ achievements }: AchievementsSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const cards = section.querySelectorAll<HTMLElement>("[data-ach]");
      if (cards.length) {
        gsap.from(cards, {
          opacity: 0,
          y: 40,
          stagger: 0.08,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".achievement-grid",
            start: "top 80%",
            toggleActions: "play none none reverse"
          }
        });
      }

      revealClip(section);
    }, section);

    return () => ctx.revert();
  }, []);

  if (!achievements.length) return null;

  const count = achievements.length;

  return (
    <section
      className="section achievements"
      id="achievements"
      ref={sectionRef}
      aria-label="Achievements"
    >
      <div className="container section-head">
        <div>
          <p className="kicker">
            <span className="kicker-num">04</span> Achievements
          </p>
          <h2 className="masthead" data-reveal>
            Proof of Work
          </h2>
        </div>
        <p className="head-meta">
          {count > 1 ? `${count} credentials` : "One credential"}
          <br />
          Verified milestones
        </p>
      </div>

      <div className="container">
        <div className="achievement-grid">
          {achievements.map((item, index) => {
            const meta = [item.issuer, item.issueDate].filter(Boolean).join(" · ");
            const hasLinks = Boolean(item.credentialUrl || item.pdfUrl);
            return (
              <article className="achievement-card" data-ach key={item._id}>
                <div className="ach-media">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={`${item.title}${item.issuer ? ` — ${item.issuer}` : ""}`}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <span className="ach-placeholder serif" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  )}
                </div>

                <div className="ach-top">
                  {item.category && <span className="ach-category">{item.category}</span>}
                  {item.issueDate && <span className="ach-date">{item.issueDate}</span>}
                </div>

                <div className="ach-body">
                  <h3 className="ach-title">{item.title}</h3>
                  {meta && <p className="ach-issuer">{meta}</p>}
                  {item.description && <p className="ach-desc">{item.description}</p>}
                  {item.credentialId && (
                    <p className="ach-credential-id">ID · {item.credentialId}</p>
                  )}
                </div>

                {hasLinks && (
                  <div className="ach-actions">
                    {item.credentialUrl && (
                      <a
                        className="ach-link"
                        href={item.credentialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Verify Credential <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {item.pdfUrl && (
                      <a
                        className="ach-link ach-link--muted"
                        href={item.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Certificate PDF <span aria-hidden="true">↓</span>
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
