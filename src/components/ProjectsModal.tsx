import React, { useRef, useState } from 'react';
import { FolderOpen, Trash2, Upload, X } from 'lucide-react';
import { CelDeskProject } from '../types/animation';
import {
  SavedProjectMeta,
  deleteSavedProject,
  listSavedProjects,
  loadProjectFromLocal,
  parseProjectArchive,
} from '../engine/exporter';
import {
  createBlankProject,
  createBouncingBallStarterProject,
  createRiggedCharacterPreset,
} from '../engine/starterProject';

interface ProjectsModalProps {
  onLoadProject: (project: CelDeskProject) => void;
  onClose: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({ onLoadProject, onClose }) => {
  const [savedList, setSavedList] = useState<SavedProjectMeta[]>(() => listSavedProjects());
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleOpenSaved = (id: string) => {
    const loaded = loadProjectFromLocal(id);
    if (loaded) {
      onLoadProject(loaded);
      onClose();
    }
  };

  const handleDeleteSaved = (id: string) => {
    deleteSavedProject(id);
    setSavedList(listSavedProjects());
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseProjectArchive(text);
      onLoadProject(parsed);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse .celdesk.json file.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Projects and Presets"
      className="fixed inset-0 z-50 bg-[#1F1D1A]/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-[#FAF7F0] border border-[#C5BBA7] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 bg-[#F3EEE3] border-b border-[#DFD7C8] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1F1D1A]">Projects & Studio Presets</h2>
            <p className="text-xs text-[#6E6659]">Load saved local projects, open starter templates, or import .celdesk.json</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close projects modal"
            className="p-1.5 rounded hover:bg-[#E5DEC9] text-[#5C564C]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {importError && (
            <div className="p-2.5 rounded bg-[#FDECE9] border border-[#E5B3A9] text-[#9A2D1A]">{importError}</div>
          )}

          {/* Starter Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[#1F1D1A]">Studio Templates & Formats</h3>
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.celdesk.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportFile(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white hover:bg-[#EFEAE0] border border-[#D8D0C0] font-medium text-[#1F1D1A]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#2D5B88]" />
                  <span>Import .celdesk.json</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onLoadProject(createBouncingBallStarterProject());
                  onClose();
                }}
                className="p-3 rounded-md bg-white hover:bg-[#FFF9EB] border border-[#D8D0C0] text-left transition-colors"
              >
                <div className="font-semibold text-[#1F1D1A]">Bouncing Ball Study</div>
                <div className="text-[11px] text-[#6E6659] mt-0.5 font-mono">1280×720 · 12 FPS · 4 Layers</div>
                <div className="text-[11px] text-[#5C564C] mt-1">Classic 12-frame squash & stretch starter animation.</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onLoadProject(createRiggedCharacterPreset());
                  onClose();
                }}
                className="p-3 rounded-md bg-white hover:bg-[#FFF9EB] border border-[#D8D0C0] text-left transition-colors"
              >
                <div className="font-semibold text-[#1F1D1A]">Rigged Arm & Parented Brush</div>
                <div className="text-[11px] text-[#6E6659] mt-0.5 font-mono">1280×720 · 12 FPS · Bone Rig</div>
                <div className="text-[11px] text-[#5C564C] mt-1">2-bone FK skeleton with keyframed pose tweening & parented child layer.</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onLoadProject(createBlankProject('Untitled 16:9 HD', 1280, 720, 12, 12));
                  onClose();
                }}
                className="p-3 rounded-md bg-white hover:bg-[#FFF9EB] border border-[#D8D0C0] text-left transition-colors"
              >
                <div className="font-semibold text-[#1F1D1A]">Blank 16:9 HD Widescreen</div>
                <div className="text-[11px] text-[#6E6659] mt-0.5 font-mono">1280×720 · 12 FPS · 12 Frames</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onLoadProject(createBlankProject('Untitled Square Loop', 1080, 1080, 12, 12));
                  onClose();
                }}
                className="p-3 rounded-md bg-white hover:bg-[#FFF9EB] border border-[#D8D0C0] text-left transition-colors"
              >
                <div className="font-semibold text-[#1F1D1A]">Blank 1:1 Social Loop</div>
                <div className="text-[11px] text-[#6E6659] mt-0.5 font-mono">1080×1080 · 12 FPS · 12 Frames</div>
              </button>
            </div>
          </div>

          {/* Local Saved Projects */}
          <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
            <h3 className="font-semibold text-[#1F1D1A]">Saved in This Browser ({savedList.length})</h3>
            {savedList.length === 0 ? (
              <p className="text-[#6E6659] p-3 rounded bg-[#F2ECE0] border border-[#E5DEC9]">
                No saved projects yet. Click Save in the top bar to store your current animation locally.
              </p>
            ) : (
              <div className="space-y-1.5">
                {savedList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded bg-white border border-[#D8D0C0]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1F1D1A] truncate">{item.name}</div>
                      <div className="text-[11px] text-[#6E6659] font-mono tabular-nums">
                        {item.width}×{item.height} · {item.totalFrames}f @ {item.fps} FPS
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenSaved(item.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1F1D1A] hover:bg-[#36322C] text-white font-medium"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        aria-label={`Delete saved project ${item.name}`}
                        className="p-1.5 rounded text-[#8A8275] hover:text-[#A93A28] hover:bg-[#FDECE9]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
