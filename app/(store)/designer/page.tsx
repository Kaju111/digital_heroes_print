"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  LoaderCircle,
  RotateCcw,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "artwork-files";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];

type SavedDesign = {
  id: string;
  name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  created_at: string;
};

export default function DesignerPage() {
  const supabase = createClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [designName, setDesignName] = useState("");
  const [zoom, setZoom] = useState(100);
  const [saving, setSaving] = useState(false);
  const [loadingDesigns, setLoadingDesigns] = useState(true);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadSavedDesigns() {
    setLoadingDesigns(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setSavedDesigns([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from("saved_designs")
        .select("id, name, file_path, file_type, file_size, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setSavedDesigns((data ?? []) as SavedDesign[]);
    } catch (err) {
      console.error("Load saved designs error:", err);
      setError("Unable to load saved designs. Please refresh.");
    } finally {
      setLoadingDesigns(false);
    }
  }

  useEffect(() => {
    void loadSavedDesigns();
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0];
    setError("");
    setMessage("");

    if (!selectedFile) return;

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError("Choose a PNG, JPG or WebP image.");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be 10 MB or less.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFile(selectedFile);
        setPreview(reader.result);

        if (!designName.trim()) {
          setDesignName(selectedFile.name.replace(/\.[^/.]+$/, ""));
        }

        setZoom(100);
      }
    };

    reader.onerror = () => {
      setError("Could not read this image. Please try again.");
    };

    reader.readAsDataURL(selectedFile);
  }

  async function handleSaveDesign() {
    if (!file) {
      setError("Please choose an image before saving.");
      return;
    }

    const name = designName.trim();

    if (!name) {
      setError("Please enter a name for your design.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    let uploadedPath: string | null = null;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setError("Please sign in before saving your artwork.");
        return;
      }

      const extensionByType: Record<string, string> = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp",
      };

      const extension = extensionByType[file.type];

      // Keep each customer's files inside their own user-ID folder.
      const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      uploadedPath = filePath;

      const { data: savedRecord, error: insertError } = await supabase
        .from("saved_designs")
        .insert({
          user_id: user.id,
          name,
          file_path: filePath,
          file_type: file.type,
          file_size: file.size,
        })
        .select("id, name, file_path, file_type, file_size, created_at")
        .single();

      if (insertError) throw insertError;

      setSavedDesigns((current) => [savedRecord as SavedDesign, ...current]);

      setMessage("Your artwork has been saved successfully.");
      setFile(null);
      setPreview("");
      setDesignName("");
      setZoom(100);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    } catch (err: unknown) {
      console.error("Save artwork error:", err);

      let errorMessage = "Unable to save artwork. Please try again.";

      if (
        typeof err === "object" &&
        err !== null &&
        "message" in err &&
        typeof err.message === "string"
      ) {
        errorMessage = err.message;

        if ("code" in err && typeof err.code === "string") {
          console.error("Supabase error code:", err.code);
        }

        if ("details" in err) {
          console.error("Supabase error details:", err.details);
        }
      }

      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error("Artwork cleanup error:", cleanupError);
        }
      }

      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  }

  async function openSavedDesign(design: SavedDesign) {
    setError("");
    setMessage("");

    try {
      const { data, error: urlError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(design.file_path, 60);

      if (urlError) throw urlError;

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Open saved design error:", err);
      setError("Unable to open this artwork. Please try again.");
    }
  }

  function resetDesign() {
    setFile(null);
    setPreview("");
    setDesignName("");
    setZoom(100);
    setError("");
    setMessage("");

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f6f3] text-[#20211f]">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div>
            <Link
              href="/dashboard"
              className="mb-2 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-black"
            >
              <ArrowLeft size={16} />
              Back to dashboard
            </Link>
            <h1 className="text-xl font-bold sm:text-2xl">Design Studio</h1>
          </div>

          <span className="rounded-full border border-black/10 px-3 py-2 text-xs text-gray-600">
            Private artwork storage
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
          Web-to-print workspace
        </p>

        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Make your design print-ready.
        </h2>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
          Upload artwork, preview it, name your design and save it securely to
          your customer account.
        </p>

        {(error || message) && (
          <div
            role={error ? "alert" : "status"}
            className={`mt-5 rounded-xl border p-4 text-sm ${
              error
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {error || message}
          </div>
        )}

        <div className="mt-7 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="h-fit rounded-2xl border border-black/10 bg-white p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                <Upload size={21} />
              </div>
              <div>
                <h3 className="font-semibold">Upload artwork</h3>
                <p className="text-xs text-gray-500">
                  PNG, JPG or WebP · Max 10 MB
                </p>
              </div>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
              id="artwork-upload"
            />

            <label
              htmlFor="artwork-upload"
              className="mt-5 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-gray-300 px-4 py-8 text-center transition hover:border-orange-500 hover:bg-orange-50/40"
            >
              <ImagePlus size={30} className="text-orange-600" />
              <span className="mt-3 text-sm font-semibold">
                Choose an image
              </span>
              <span className="mt-1 text-xs text-gray-500">
                Select a file from your device
              </span>
            </label>

            {file && (
              <div className="mt-4 rounded-xl bg-gray-50 p-3">
                <p className="break-all text-sm font-medium">{file.name}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            )}

            <label
              htmlFor="design-name"
              className="mt-5 block text-sm font-semibold"
            >
              Design name
            </label>

            <input
              id="design-name"
              value={designName}
              onChange={(event) => setDesignName(event.target.value)}
              maxLength={100}
              placeholder="e.g. My label design"
              className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-3 text-sm outline-none focus:border-orange-500"
            />

            <div className="mt-7 flex items-center justify-between">
              <label htmlFor="zoom" className="text-sm font-semibold">
                Preview size
              </label>
              <span className="text-sm font-medium text-orange-600">
                {zoom}%
              </span>
            </div>

            <input
              id="zoom"
              type="range"
              min="25"
              max="150"
              step="5"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              disabled={!preview}
              className="mt-4 w-full accent-orange-500"
            />

            <button
              type="button"
              onClick={resetDesign}
              disabled={!preview || saving}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl cursor-pointer border border-gray-200 px-4 py-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-40"
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleSaveDesign}
              disabled={!file || !designName.trim() || saving}
              className="mt-3 flex w-full items-center justify-center cursor-pointer gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <CheckCircle2 size={17} />
              )}
              {saving ? "Saving artwork..." : "Save design"}
            </button>
          </aside>

          <section className="overflow-hidden rounded-2xl border border-black/10 bg-white">
            <div className="border-b border-black/10 px-5 py-4">
              <h3 className="font-semibold">Artwork preview</h3>
              <p className="mt-1 text-xs text-gray-500">
                Preview area · Not to physical scale
              </p>
            </div>

            <div className="flex min-h-[420px] items-center justify-center overflow-hidden bg-[#ecece8] p-5 sm:min-h-[560px] sm:p-10">
              <div className="relative flex aspect-square w-full max-w-[430px] items-center justify-center overflow-hidden border-2 border-dashed border-orange-500 bg-white shadow-sm">
                <span className="absolute left-2 top-2 z-10 bg-white/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-orange-700">
                  Printable area
                </span>

                {preview ? (
                  <img
                    src={preview}
                    alt="Uploaded artwork preview"
                    draggable={false}
                    style={{
                      width: `${zoom}%`,
                      height: `${zoom}%`,
                      objectFit: "contain",
                      maxWidth: "none",
                      maxHeight: "none",
                    }}
                    className="pointer-events-none select-none"
                  />
                ) : (
                  <div className="px-6 text-center">
                    <ImagePlus size={34} className="mx-auto text-orange-600" />
                    <h4 className="mt-4 font-semibold">
                      Your artwork goes here
                    </h4>
                    <p className="mt-2 text-sm text-gray-500">
                      Upload an image to preview it inside the printable area.
                    </p>
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="mt-5 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600 cursor-pointer"
                    >
                      Upload artwork
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-black/10 px-5 py-4">
              <CheckCircle2
                size={18}
                className="mt-0.5 shrink-0 text-emerald-600"
              />
              <p className="text-xs leading-5 text-gray-500">
                Saved files are stored in a private bucket. This preview does
                not yet represent a print-approved proof.
              </p>
            </div>
          </section>
        </div>

        <section className="mt-8 rounded-2xl border border-black/10 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Saved designs</h3>
              <p className="mt-1 text-sm text-gray-500">
                Artwork saved to your account.
              </p>
            </div>
            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
              {savedDesigns.length} saved
            </span>
          </div>

          {loadingDesigns ? (
            <p className="mt-6 text-sm text-gray-500">
              Loading saved designs...
            </p>
          ) : savedDesigns.length === 0 ? (
            <p className="mt-6 rounded-xl bg-gray-50 p-5 text-sm text-gray-500">
              No saved designs yet. Upload an image and select Save design.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedDesigns.map((design) => (
                <article
                  key={design.id}
                  className="rounded-xl border border-gray-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-orange-50 p-3 text-orange-600">
                      <ImagePlus size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="break-words text-sm font-semibold">
                        {design.name}
                      </h4>
                      <p className="mt-1 text-xs text-gray-500">
                        {(design.file_size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {new Date(design.created_at).toLocaleDateString(
                          "en-IN",
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSavedDesign(design)}
                    className="mt-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-50 cursor-pointer"
                  >
                    Open artwork
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
