"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Container } from "@/components/container";
import { ProductCard } from "@/components/product-card";
import { toCatalogProduct } from "@/lib/products";
import type { ApiProductListItem, CatalogProduct } from "@/lib/types";

const POPULAR_SEARCHES = ["Kaos", "Hoodie", "Jaket", "Celana", "Sale"];

type SearchState = {
  results: CatalogProduct[];
  synonymTarget: string | null;
  loading: boolean;
  error: string | null;
};

const EMPTY_STATE: SearchState = { results: [], synonymTarget: null, loading: false, error: null };

export function SearchClient() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [state, setState] = useState<SearchState>(EMPTY_STATE);

  const rawQuery = query.trim();

  useEffect(() => {
    if (rawQuery === "") {
      /* eslint-disable-next-line react-hooks/set-state-in-effect */
      setState(EMPTY_STATE);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, loading: true, error: null }));
      fetch(`/api/search?q=${encodeURIComponent(rawQuery)}`)
        .then(async (res) => {
          if (cancelled) return;
          const data = await res.json();
          if (!res.ok) {
            setState({ results: [], synonymTarget: null, loading: false, error: data.error ?? "SEARCH_FAILED" });
            return;
          }
          setState({
            results: (data.results as ApiProductListItem[]).map(toCatalogProduct),
            synonymTarget: data.synonymTarget ?? null,
            loading: false,
            error: null,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setState({ results: [], synonymTarget: null, loading: false, error: "NETWORK_ERROR" });
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [rawQuery]);

  return (
    <Container maxWidth={1000} className="pt-5 pb-16">
      <div className="relative mb-5">
        <Search
          size={18}
          stroke="rgba(32,31,29,0.5)"
          strokeWidth={2}
          className="absolute left-3 top-1/2 -translate-y-1/2"
        />
        <input
          type="text"
          placeholder="Cari produk... (coba ketik 'hodie')"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 text-[15px] bg-transparent border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none"
          autoFocus
        />
      </div>

      {rawQuery === "" ? (
        <div>
          <div className="text-xs opacity-60 mb-2.5">Pencarian populer</div>
          <div className="flex gap-2 flex-wrap">
            {POPULAR_SEARCHES.map((label) => (
              <button
                key={label}
                onClick={() => setQuery(label.toLowerCase())}
                className="text-[13px] border border-divider bg-transparent px-3.5 py-1.5 rounded-full cursor-pointer hover:border-accent hover:text-accent"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          {state.synonymTarget && (
            <div className="text-[13px] opacity-70 mb-3.5">
              Menampilkan hasil untuk &ldquo;<b>{state.synonymTarget}</b>&rdquo;
            </div>
          )}
          {state.error ? (
            <div className="text-center py-[50px] px-[18px] opacity-60">
              Gagal memuat hasil pencarian. Coba lagi.
            </div>
          ) : (
            <>
              <div className="text-[13px] opacity-60 mb-3.5">
                {state.loading ? "Mencari..." : `${state.results.length} hasil untuk "${query}"`}
              </div>
              {state.results.length > 0 ? (
                <div
                  className="grid gap-4"
                  style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}
                >
                  {state.results.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                !state.loading && (
                  <div className="text-center py-[50px] px-[18px] opacity-60">
                    Nggak ketemu hasil buat itu. Coba kata kunci lain.
                  </div>
                )
              )}
            </>
          )}
        </div>
      )}
    </Container>
  );
}
