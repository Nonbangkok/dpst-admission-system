import React from "react";
import Image from "next/image";
import { RotateCw, Image as ImageIcon } from "lucide-react";
import { Attachment } from "../../types";

interface AttachmentViewerProps {
  filteredAttachments: Attachment[];
  zoom: number;
  rotations: Record<number, number>;
  handleRotate: (id: number) => void;
}

export function AttachmentViewer({
  filteredAttachments,
  zoom,
  rotations,
  handleRotate,
}: AttachmentViewerProps) {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-8 flex flex-col justify-start items-center bg-slate-950/40 relative">
      {filteredAttachments.length > 0 ? (
        filteredAttachments.map((attachment, idx) => {
          const rotation = rotations[attachment.id] || 0;
          return (
            <div
              key={attachment.id}
              className="w-full max-w-lg bg-slate-900 border border-white/5 rounded-2xl overflow-hidden shadow-2xl relative group"
            >
              {/* Document metadata label & actions */}
              <div className="bg-slate-950 px-4 py-2 border-b border-white/5 flex items-center justify-between text-[10px] text-slate-500 font-bold">
                <span className="truncate max-w-[200px]" title={attachment.originalName}>
                  {attachment.originalName} ({Math.round(attachment.fileSize / 1024)} KB)
                </span>
                <div className="flex items-center gap-3">
                  <span>หน้า {idx + 1}</span>
                  <button
                    onClick={() => handleRotate(attachment.id)}
                    className="flex items-center gap-1.5 p-1 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer font-bold"
                  >
                    <RotateCw className="h-3 w-3" />
                    <span>หมุน 90°</span>
                  </button>
                </div>
              </div>

              {/* Image rendering using Next.js Image with CSS hardware-accelerated transform */}
              <div className="flex items-center justify-center p-4 bg-slate-950/20 overflow-hidden relative min-h-[300px]">
                <Image
                  src={`/api/upload/${attachment.storedName}`}
                  alt={attachment.originalName}
                  width={800}
                  height={1000}
                  unoptimized
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: "center center",
                  }}
                  className="max-w-full h-auto object-contain transition-transform duration-200 select-none pointer-events-none rounded-xl"
                />
              </div>
            </div>
          );
        })
      ) : (
        <div className="flex flex-col items-center justify-center text-center h-full text-slate-500 py-16">
          <ImageIcon className="h-10 w-10 text-slate-700 mb-3" />
          <p className="text-sm font-semibold">ไม่มีภาพหลักฐานประเภทนี้อัปโหลดในระบบ</p>
          <p className="text-xs text-slate-600 mt-1">ผู้สมัครไม่ได้ยื่นเอกสารส่วนนี้แนบเข้ามา</p>
        </div>
      )}
    </div>
  );
}
