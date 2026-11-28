import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { getService, workProcess } from "@/data/portfolioData";
import { t } from "@/i18n";
import { cx } from "@/lib/utils";
import { Icon } from "@/components/ui/Icon";
import styles from "./MegaMenu.module.css";

// The panel's columns (labels in i18n: mega.cols.*). A string is a service
// slug with its own page; { item } is an offer with no page yet — its label
// is mega.items.<item> and it links to /contact. Each service appears once.
const COLUMNS = [
  { id: "brand", items: ["logo-design", "product-labeling"] },
  { id: "print", items: ["flyer-creation", "poster-design", "canvas-wall-decals"] },
  { id: "design", items: ["web-design", "ui-ux-design", { item: "animations" }] },
  { id: "build", items: [{ item: "applications" }, { item: "aiImplementations" }, { item: "aiAutomation" }, { item: "configurators" }, { item: "maintenance" }] },
  { id: "film", items: [{ item: "corporateVideos" }, { item: "eventFilms" }, { item: "photography" }] },
  { id: "content", items: ["social-media-covers", "infographics", { item: "campaign" }, { item: "copy" }, { item: "ads" }] },
];

const resolve = (entry) => {
  if (typeof entry !== "string") return { key: entry.item, to: "/contact", label: t(`mega.items.${entry.item}`) };
  const service = getService(entry);
  return service && { key: entry, to: `/services/${entry}`, label: service.title };
};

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
                  {column.items.map(resolve).filter(Boolean).map((link, i) => {
                    return (
                      <li key={link.key} style={{ "--delay": `${0.03 * (c + i)}s` }}>
                        <Link to={link.to} className={styles.item}>
                          {link.label}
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
