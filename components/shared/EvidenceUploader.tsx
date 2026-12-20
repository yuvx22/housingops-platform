"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { uploadAttachment, type AttachableEntityType } from "@/lib/actions/attachments";

type EvidenceUploaderProps = {
  entityType: AttachableEntityType;
  entityId: string;
  label?: string;
};

export default function EvidenceUploader({
  entityType,
  entityId,
  label = "Attach evidence",
}: EvidenceUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;

    startTransition(async () => {
      const failures: string[] = [];

      for (const file of Array.from(files)) {
        const body = new FormData();
        body.set("entityType", entityType);
        body.set("entityId", entityId);
        body.set("file", file);

        const result = await uploadAttachment(body);
        if ("error" in result) {
          failures.push(`${file.name} (${result.error})`);
        }
      }

      setMessage(failures.length > 0 ? `Some files failed: ${failures.join(", ")}` : "Evidence uploaded.");
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label className="cursor-pointer rounded-md border border-slate-700 px-2 py-1 font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800">
        {isPending ? "Uploading..." : label}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
          multiple
          disabled={isPending}
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
      </label>
      {message ? <span className="text-slate-500">{message}</span> : null}
    </div>
  );
}
