import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Paperclip, X } from "lucide-react";
import { useNavigate } from "react-router";

import { uploadAttachments, type BugAttachment } from "../../services/attachmentService";
import { createBug } from "../../services/bugService";
import { getApiErrorMessage } from "../../lib/apiErrors";
import BugLoader from "../common/BugLoader";
import {
  BUG_FREQUENCIES,
  BUG_PRIORITIES,
  BUG_SEVERITIES,
  type BugFrequency,
  type BugPriority,
  type BugSeverity,
} from "../../types/bug";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

class AttachmentUploadError extends Error {}

export default function BugCreateForm({
  workspaceId,
  projectId,
  onCancel,
}: {
  workspaceId: string;
  projectId: string;
  onCancel: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [expectedResult, setExpectedResult] = useState("");
  const [actualResult, setActualResult] = useState("");
  const [stepsText, setStepsText] = useState("");
  const [severity, setSeverity] = useState<BugSeverity>("medium");
  const [priority, setPriority] = useState<BugPriority>("medium");
  const [frequency, setFrequency] = useState<BugFrequency>("sometimes");
  const [files, setFiles] = useState<File[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<BugAttachment[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      let attachments = uploadedFiles;
      if (files.length > 0) {
        let uploaded: BugAttachment[];
        try {
          uploaded = await uploadAttachments(
            workspaceId,
            projectId,
            files,
            setUploadProgress,
          );
        } catch (uploadError) {
          throw new AttachmentUploadError(
            getApiErrorMessage(uploadError, "Unable to upload attachments."),
          );
        }
        attachments = [...attachments, ...uploaded];
        setUploadedFiles(attachments);
        setFiles([]);
      }

      const reproductionSteps = stepsText
        .split("\n")
        .map((instruction) => instruction.trim())
        .filter(Boolean)
        .map((instruction, index) => ({ stepNumber: index + 1, instruction }));

      return createBug(workspaceId, projectId, {
        title: title.trim(),
        description: description.trim(),
        expectedResult: expectedResult.trim(),
        actualResult: actualResult.trim(),
        reproductionSteps,
        severity,
        priority,
        frequency,
        attachments: attachments.map(({ attachmentId }) => ({ attachmentId })),
      });
    },
    onSuccess: async ({ data: bug }) => {
      await queryClient.invalidateQueries({
        queryKey: ["bugs", workspaceId, projectId],
      });
      await queryClient.invalidateQueries({ queryKey: ["all-bugs", workspaceId] });
      navigate(`/projects/${encodeURIComponent(projectId)}/bugs/${encodeURIComponent(bug._id)}`);
    },
    onError: (mutationError) => {
      setError(
        mutationError instanceof AttachmentUploadError
          ? mutationError.message
          : getApiErrorMessage(mutationError, "Unable to create bug."),
      );
      setUploadProgress(0);
    },
  });

  const chooseFiles = (selected: FileList | null) => {
    if (!selected) return;
    const nextFiles = Array.from(selected);
    if (uploadedFiles.length + nextFiles.length > 5) {
      setError("A bug can include up to five attachments.");
      return;
    }
    const invalidFile = nextFiles.find(
      (file) => !ACCEPTED_TYPES.has(file.type) || file.size > MAX_FILE_SIZE,
    );
    if (invalidFile) {
      setError(
        !ACCEPTED_TYPES.has(invalidFile.type)
          ? `${invalidFile.name} has an unsupported file type.`
          : `${invalidFile.name} exceeds the 10 MB per-file limit.`,
      );
      return;
    }
    setError("");
    setFiles((existing) => [...existing, ...nextFiles]);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (
      !title.trim() ||
      !description.trim() ||
      !expectedResult.trim() ||
      !actualResult.trim()
    ) {
      setError("Complete the title, description, expected result, and actual result.");
      return;
    }
    if (files.length + uploadedFiles.length > 5) {
      setError("A bug can include up to five attachments.");
      return;
    }
    mutation.mutate();
  };

  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Report a bug</h2>
          <p className="mt-1 text-sm text-secondary">Add enough detail for a teammate to reproduce and verify the issue.</p>
        </div>
        <button type="button" className="icon-button" aria-label="Close bug form" onClick={onCancel}><X size={18} /></button>
      </div>

      <form className="grid gap-4 md:grid-cols-2" onSubmit={submit}>
        <div className="md:col-span-2">
          <label htmlFor="bug-title" className="field-label">Title</label>
          <input id="bug-title" className="input-control" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="bug-description" className="field-label">Description</label>
          <textarea id="bug-description" className="input-control min-h-24 resize-y" value={description} onChange={(event) => setDescription(event.target.value)} rows={4} required />
        </div>
        <div>
          <label htmlFor="bug-expected" className="field-label">Expected result</label>
          <textarea id="bug-expected" className="input-control min-h-20 resize-y" value={expectedResult} onChange={(event) => setExpectedResult(event.target.value)} required rows={3} />
        </div>
        <div>
          <label htmlFor="bug-actual" className="field-label">Actual result</label>
          <textarea id="bug-actual" className="input-control min-h-20 resize-y" value={actualResult} onChange={(event) => setActualResult(event.target.value)} required rows={3} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="bug-steps" className="field-label">Reproduction steps <span className="font-normal text-secondary">(one step per line)</span></label>
          <textarea id="bug-steps" className="input-control min-h-20 resize-y" value={stepsText} onChange={(event) => setStepsText(event.target.value)} rows={3} />
        </div>
        <div>
          <label htmlFor="bug-severity" className="field-label">Severity</label>
          <select id="bug-severity" className="input-control capitalize" value={severity} onChange={(event) => setSeverity(event.target.value as BugSeverity)}>
            {BUG_SEVERITIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="bug-priority" className="field-label">Priority</label>
          <select id="bug-priority" className="input-control capitalize" value={priority} onChange={(event) => setPriority(event.target.value as BugPriority)}>
            {BUG_PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="bug-frequency" className="field-label">Frequency</label>
          <select id="bug-frequency" className="input-control capitalize" value={frequency} onChange={(event) => setFrequency(event.target.value as BugFrequency)}>
            {BUG_FREQUENCIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="bug-attachments" className="field-label">Attachments</label>
          <input
            id="bug-attachments"
            className="input-control file:mr-3 file:rounded-lg file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-xs"
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
            multiple
            onChange={(event) => {
              chooseFiles(event.currentTarget.files);
              event.currentTarget.value = "";
            }}
          />
          <p className="mt-1 text-xs text-secondary">JPEG, PNG, WebP, MP4, or QuickTime; up to 5 files, 10 MB each.</p>
        </div>
        {(files.length > 0 || uploadedFiles.length > 0) && (
          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-medium">Attachments ({files.length + uploadedFiles.length}/5)</p>
            <ul className="space-y-1">
              {uploadedFiles.map((file) => (
                <li key={`${file.attachmentId ?? file.filename}-${file.uploadedAt}`} className="flex min-w-0 items-center gap-2 text-xs text-secondary">
                  <Paperclip size={13} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate" title={file.filename}>{file.filename}</span>
                  <span className="badge-neutral shrink-0">Uploaded</span>
                </li>
              ))}
              {files.map((file, index) => (
                <li key={`${file.name}-${file.lastModified}`} className="flex min-w-0 items-center gap-2 text-xs text-secondary">
                  <Paperclip size={13} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                  <button
                    type="button"
                    className="icon-button h-7 w-7 shrink-0"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="md:col-span-2" aria-live="polite">
            <div className="mb-1 flex justify-between text-xs"><span>Uploading attachments</span><span>{uploadProgress}%</span></div>
            <progress className="h-2 w-full accent-primary" max={100} value={uploadProgress} aria-label="Attachment upload progress" aria-valuetext={`${uploadProgress}% uploaded`} />
          </div>
        )}
        {error && <p className="form-error md:col-span-2" role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <button type="submit" className="button-primary" disabled={mutation.isPending} aria-busy={mutation.isPending}>
            {mutation.isPending && <BugLoader variant="button" />}
            {mutation.isPending ? (uploadProgress > 0 ? "Uploading and saving..." : "Saving bug...") : "Create bug"}
          </button>
          <button type="button" className="button-secondary" disabled={mutation.isPending} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
