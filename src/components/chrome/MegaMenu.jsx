import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { getService, workProcess } from "@/data/portfolioData";
import { t } from "@/i18n";
import { cx } from "@/lib/utils";
import { Icon } from "@/components/ui/Icon";
import styles from "./MegaMenu.module.css";

// services grouped into the panel's columns (labels in i18n: mega.cols.*)
const COLUMNS = [
  { id: "brand", slugs: ["logo-design", "product-labeling"] },
  { id: "print", slugs: ["flyer-creation", "poster-design", "canvas-wall-decals"] },
  { id: "digital", slugs: ["web-design", "ui-ux-design"] },
  { id: "social", slugs: ["social-media-covers", "infographics"] },
];

/* "Services" in the top bar: hover (or the chevron, for keyboards) opens a
   full-width panel with every service in four columns and a "how I work"
   card. Clicking the word itself still opens /services. */
export default function MegaMenu({ page }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // a short delay both ways, so crossing the gap to the panel doesn't close it
  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), 80);
  };
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 160);
  };

  return (
    <div
      className={styles.wrap}
      onPointerEnter={(event) => event.pointerType === "mouse" && show()}
      onPointerLeave={(event) => event.pointerType === "mouse" && hide()}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <NavLink to={page.to} className={styles.link}>
        {page.label}
      </NavLink>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="mega-menu"
        aria-label={t("mega.show")}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="chevRight" size={12} className={cx(styles.chev, open && styles.chevOpen)} />
      </button>

      {/* always in the DOM and shown with CSS; inert while closed so it never catches clicks */}
      <div id="mega-menu" className={cx(styles.panel, open && styles.open)} inert={!open}>
            {COLUMNS.map((column, c) => (
              <div key={column.id} className={styles.column}>
                <p className={cx(styles.head, "mono")}>{t(`mega.cols.${column.id}`)}</p>
                <ul>
                  {column.slugs.map((slug, i) => {
                    const service = getService(slug);
                    if (!service) return null;
                    return (
                      <li key={slug} style={{ "--delay": `${0.04 * (c + i)}s` }}>
                        <Link to={`/services/${slug}`} className={styles.item}>
                          {service.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <aside className={styles.card}>
              <p className={cx(styles.head, "mono")}>{t("mega.how")}</p>
              <ol>
                {workProcess.steps.map(([title, text]) => (
                  <li key={title}>
                    <b>{title}</b>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
              <Link to="/services" className={styles.all}>
                {t("mega.all")} <Icon name="arrow" size={13} />
              </Link>
            </aside>
      </div>
    </div>
  );
}
