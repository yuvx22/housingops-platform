type ActivityItemProps = {
  title: string;
  description: string;
  time: string;
};

export default function ActivityItem({
  title,
  description,
  time,
}: ActivityItemProps) {
  return (
    <div className="border-b border-slate-800 pb-4 last:border-none last:pb-0">
      <div className="flex items-start gap-3">
        <div className="mt-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />

        <div>
          <p className="text-sm font-medium text-slate-200">{title}</p>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
          <p className="mt-1 text-xs text-slate-600">{time}</p>
        </div>
      </div>
    </div>
  );
}
