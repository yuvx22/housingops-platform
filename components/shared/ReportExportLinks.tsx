type ReportExportLinksProps = {
  label: string;
  pdfHref: string;
  csvHref?: string;
};

export default function ReportExportLinks({ label, pdfHref, csvHref }: ReportExportLinksProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-slate-500">{label}</span>
      <a
        href={pdfHref}
        className="rounded-md border border-slate-700 px-2 py-1 font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
      >
        Export PDF
      </a>
      {csvHref ? (
        <a
          href={csvHref}
          className="rounded-md border border-slate-700 px-2 py-1 font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
        >
          Export CSV
        </a>
      ) : null}
    </div>
  );
}
