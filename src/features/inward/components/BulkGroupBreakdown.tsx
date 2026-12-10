"use client";

import React, { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { InwardGroupSummary } from "../inward.schema";

interface BulkGroupBreakdownProps {
  groups: InwardGroupSummary[];
  totalGroupCount: number;
  selectedGroupKey: string | null;
  onSelectGroup: (groupKey: string | null) => void;
}

export const BulkGroupBreakdown: React.FC<BulkGroupBreakdownProps> = ({
  groups,
  totalGroupCount,
  selectedGroupKey,
  onSelectGroup,
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  useEffect(() => {
    setPage(1);
  }, [groups.length]);

  const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedGroups = groups.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="bg-blue-50/40 border border-blue-200/70 rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-blue-200/60 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-blue-900 flex items-center gap-1.5">
          <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Purchase Voucher Breakdown ({groups.length}
            {groups.length !== totalGroupCount ? ` of ${totalGroupCount}` : ""} groups)
          </span>
        </div>
        <span className="text-xs font-medium text-blue-700/80">
          Click a card to filter vehicles below
        </span>
      </div>

      <div className="p-4">
        {groups.length === 0 ? (
          <div className="py-6 text-center text-xs font-medium text-slate-500">
            No model groups match the current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-sm">
            {pagedGroups.map((g) => {
              const isSelected = selectedGroupKey === g.groupKey;
              return (
                <button
                  key={g.groupKey}
                  type="button"
                  onClick={() => onSelectGroup(isSelected ? null : g.groupKey)}
                  className={`text-left bg-white rounded-xl px-3.5 py-2.5 flex justify-between items-center gap-3 border transition-all cursor-pointer ${
                    isSelected
                      ? "border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/30"
                      : "border-blue-100 hover:border-blue-300"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {g.modelName} &bull; {g.colorName}
                    </div>
                    <div className="text-xs tabular-nums text-slate-500 truncate">
                      Code: {g.modelCode} | Spec: {g.specCode} | Color: {g.colorCode}
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0 whitespace-nowrap">
                    <div className="font-semibold text-blue-700">{g.qty} units</div>
                    <div className="text-xs text-slate-600">Net ₹{formatInr(g.netTotal)}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <PaginationBar
        currentPage={safePage}
        totalPages={totalPages}
        pageSize={pageSize}
        pageSizeOptions={[4, 6, 10, 20]}
        totalItems={groups.length}
        itemLabel="groups"
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
    </div>
  );
};
