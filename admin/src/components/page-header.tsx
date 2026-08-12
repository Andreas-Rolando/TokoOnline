import { MODULE_TITLES, AUDIT_LOGGED_MODULES } from "@/lib/nav";
import type { ModuleId } from "@/lib/types";

export function PageHeader({ moduleId }: { moduleId: ModuleId }) {
  const [breadcrumb, title] = MODULE_TITLES[moduleId];
  const showAudit = AUDIT_LOGGED_MODULES.includes(moduleId);

  return (
    <div className="flex items-baseline justify-between mb-7 gap-4 flex-wrap">
      <div>
        <div className="text-xs text-muted uppercase tracking-[0.06em] mb-1">{breadcrumb}</div>
        <h1 className="font-heading font-normal text-[32px] m-0">{title}</h1>
      </div>
      {showAudit && (
        <div className="text-xs text-muted border border-divider px-3 py-2 rounded-sm">
          Semua perubahan tercatat di Audit Log
        </div>
      )}
    </div>
  );
}
