"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/components/ui";

// PRD_1.md §6.2/§6.3 — Homepage Section Builder + Draft & Publish.
// Draft Theme + sections dari GET /api/theme, reorder/visibility lewat PATCH
// /api/theme/sections, publish lewat POST /api/theme/publish. Editor Design Tokens di
// bawah masih demo statis (out of scope sesi ini) — publish tetap memindahkan seluruh
// baris Theme (termasuk tokens_json apa adanya) dari draft ke published.
const SWATCHES = ["#b68235", "#201f1d", "#7a6a4f", "#4a5a4a"];
const SHAPES = ["Sharp", "Soft", "Rounded"] as const;

type HomepageSection = {
  id: number;
  themeId: number;
  type: string;
  position: number;
  configJson: unknown;
  isVisible: boolean;
};

type ThemeResponse = {
  theme: {
    id: number;
    status: "draft" | "published";
    sections: HomepageSection[];
  } | null;
};

function summarizeConfig(configJson: unknown): string {
  if (configJson && typeof configJson === "object") {
    const entries = Object.entries(configJson as Record<string, unknown>);
    if (entries.length === 0) return "—";
    return entries.map(([k, v]) => `${k}: ${v}`).join(" · ");
  }
  return configJson == null ? "—" : String(configJson);
}

export default function ThemePage() {
  const [shape, setShape] = useState<(typeof SHAPES)[number]>("Soft");
  const [themeId, setThemeId] = useState<number | null>(null);
  const [themeStatus, setThemeStatus] = useState<"draft" | "published" | null>(null);
  const [sections, setSections] = useState<HomepageSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/theme")
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Gagal memuat tema");
        }
        return res.json() as Promise<ThemeResponse>;
      })
      .then((json) => {
        if (cancelled) return;
        if (json.theme) {
          setThemeId(json.theme.id);
          setThemeStatus(json.theme.status);
          setSections(json.theme.sections);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gagal memuat tema");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function persistSections(next: HomepageSection[]) {
    try {
      const res = await fetch("/api/theme/sections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next.map((s) => ({ id: s.id, position: s.position, isVisible: s.isVisible }))),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Gagal menyimpan urutan section");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan urutan section");
    }
  }

  function move(index: number, dir: -1 | 1) {
    setSections((cur) => {
      const arr = [...cur];
      const j = index + dir;
      if (j < 0 || j >= arr.length) return cur;
      [arr[index], arr[j]] = [arr[j], arr[index]];
      const renumbered = arr.map((s, i) => ({ ...s, position: i }));
      void persistSections(renumbered);
      return renumbered;
    });
  }

  function toggleVisible(index: number) {
    setSections((cur) => {
      const arr = cur.map((s, i) => (i === index ? { ...s, isVisible: !s.isVisible } : s));
      void persistSections(arr);
      return arr;
    });
  }

  async function publish() {
    setPublishing(true);
    setNote("");
    try {
      const res = await fetch("/api/theme/publish", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Gagal publish tema");
      setThemeStatus(body.theme?.status ?? "published");
      setNote("Tema dipublish — storefront sekarang menampilkan versi ini.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Gagal publish tema");
    } finally {
      setPublishing(false);
      window.setTimeout(() => setNote(""), 4000);
    }
  }

  return (
    <div>
      <PageHeader moduleId="theme" />

      {error && <div className="card text-sm text-accent-700 mb-6">{error}</div>}

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="flex justify-between items-baseline mb-1.5">
            <div className="card-title">Design Tokens</div>
            <span className="tag tag-outline">{themeStatus === "published" ? "Published" : "Draft"}</span>
          </div>
          <div className="text-xs text-muted mb-3.5">
            Satu tema, tanpa preset. Publish memindahkan draft ke storefront. (Editor token warna/font/bentuk
            di bawah masih demo — belum tersambung ke `tokens_json`.)
          </div>
          <div className="field">
            <label>Warna Primer</label>
            <div className="flex gap-2">
              {SWATCHES.map((hex) => (
                <div
                  key={hex}
                  className="w-8 h-8 rounded-sm border border-divider"
                  style={{ background: hex }}
                />
              ))}
            </div>
          </div>
          <div className="field">
            <label>Pasangan Font</label>
            <select className="input" defaultValue="cormorant-lora">
              <option value="cormorant-lora">Cormorant Garamond / Lora</option>
            </select>
          </div>
          <div className="field">
            <label>Bentuk</label>
            <div className="seg">
              {SHAPES.map((s) => (
                <button key={s} className={cn("seg-opt", shape === s && "seg-active")} onClick={() => setShape(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <button className="btn btn-primary btn-block mt-3.5" onClick={publish} disabled={publishing || !themeId}>
            {publishing ? "Mempublish…" : "Publish Tema"}
          </button>
          {note && <div className="text-xs text-accent-700 mt-2">{note}</div>}
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Homepage Section Builder</div>
          {loading ? (
            <div className="text-sm text-muted">Memuat…</div>
          ) : sections.length === 0 ? (
            <div className="text-sm text-muted">
              Belum ada draft tema/section — kemungkinan seed data belum dijalankan.
            </div>
          ) : (
            sections.map((s, i) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 border-b border-divider last:border-b-0">
                <div className="flex flex-col">
                  <span>{s.type}</span>
                  <span className="text-xs text-muted">{summarizeConfig(s.configJson)}</span>
                </div>
                <div className="flex gap-1.5 items-center">
                  <button className="btn-icon" title="Naik" onClick={() => move(i, -1)}>
                    &uarr;
                  </button>
                  <button className="btn-icon" title="Turun" onClick={() => move(i, 1)}>
                    &darr;
                  </button>
                  <button
                    className={`tag ${s.isVisible ? "tag-accent" : "tag-neutral"}`}
                    onClick={() => toggleVisible(i)}
                    title="Klik untuk toggle tampil/sembunyi"
                  >
                    {s.isVisible ? "Tampil" : "Sembunyi"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
