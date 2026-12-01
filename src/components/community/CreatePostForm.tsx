import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { X, Image as ImageIcon, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { createPostFn, getMediaUploadUrlFn } from "@/lib/community.functions";
import { validateMediaFile, validatePostContent } from "@/lib/sanitize";
import { Badge } from "@/components/ui/badge";

const AVAILABLE_TAGS = [
  "question",
  "showcase",
  "tips",
  "announcement",
  "collaboration",
  "feedback",
  "tutorial",
  "discussion",
];

export function CreatePostForm({ onSuccess }: { onSuccess?: () => void }) {
  const [content, setContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createFn = useServerFn(createPostFn);
  const getUploadUrlFn = useServerFn(getMediaUploadUrlFn);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Validate each file
    for (const file of files) {
      const validation = validateMediaFile(file);
      if (!validation.valid) {
        alert(validation.error);
        return;
      }
    }

    if (selectedFiles.length + files.length > 5) {
      alert("Maximum 5 media files allowed");
      return;
    }

    setSelectedFiles((prev) => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate content
    const validation = validatePostContent(content);
    if (!validation.valid) {
      setError(validation.error || "Invalid content");
      return;
    }

    try {
      setUploading(true);

      // Upload media files
      const mediaUrls: string[] = [];

      for (const file of selectedFiles) {
        // Get signed upload URL
        const uploadInfo = await getUploadUrlFn({
          data: { filename: file.name },
        });

        // Upload file
        const uploadResponse = await fetch(uploadInfo.uploadUrl, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type,
          },
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload file");
        }

        mediaUrls.push(uploadInfo.publicUrl);
      }

      // Create post
      const result = await createFn({
        data: {
          content,
          mediaUrls,
          tags: selectedTags,
        },
      });

      console.log("[CreatePostForm] Post created:", result);

      // Reset form
      setContent("");
      setSelectedFiles([]);
      setSelectedTags([]);
      onSuccess?.();
    } catch (err: any) {
      console.error("[CreatePostForm] Error:", err);
      
      // Extract the actual error message
      let errorMessage = "Failed to create post";
      
      if (err.message) {
        errorMessage = err.message;
      } else if (err.error?.message) {
        errorMessage = err.error.message;
      } else if (typeof err === "string") {
        errorMessage = err;
      }
      
      setError(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const charCount = content.length;
  const maxChars = 5000;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div>
        <Label htmlFor="content">What's on your mind?</Label>
        <Textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts, beats, or ask a question..."
          className="mt-2 min-h-32 resize-none"
          maxLength={maxChars}
        />
        <p className="mt-1 text-xs text-muted-foreground text-right">
          {charCount}/{maxChars}
        </p>
      </div>

      {/* Tags Selection */}
      <div>
        <Label>Tags (optional)</Label>
        <div className="mt-2 flex flex-wrap gap-2">
          {AVAILABLE_TAGS.map((tag) => (
            <Badge
              key={tag}
              variant={selectedTags.includes(tag) ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      {/* Media Upload */}
      <div>
        <Label>Media (optional)</Label>
        <div className="mt-2">
          <label
            htmlFor="media-upload"
            className="flex h-24 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-white/20 hover:border-white/40 transition"
          >
            <div className="text-center">
              <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                Click to upload images/videos
              </p>
              <p className="text-xs text-muted-foreground">Max 5 files, 10MB each</p>
            </div>
          </label>
          <Input
            id="media-upload"
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>

        {/* Preview Selected Files */}
        {selectedFiles.length > 0 && (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {selectedFiles.map((file, i) => (
              <div key={i} className="relative aspect-square">
                <img
                  src={URL.createObjectURL(file)}
                  alt=""
                  className="h-full w-full rounded-lg object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="absolute -right-1 -top-1 rounded-full bg-destructive p-1 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={uploading || !content.trim()}>
          {uploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Posting...
            </>
          ) : (
            "Post"
          )}
        </Button>
      </div>
    </form>
  );
}
