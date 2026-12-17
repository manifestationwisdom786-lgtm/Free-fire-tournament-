import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree, Terminal } from 'lucide-react';

interface FlutterFile {
  path: string;
  size: number;
  isBinary: boolean;
  content?: string;
}

export const FlutterCodeExplorer: React.FC = () => {
  const [files, setFiles] = useState<FlutterFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('pubspec.yaml');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/flutter-files')
      .then((res) => res.json())
      .then((data: { files?: FlutterFile[] }) => {
        const list = data.files || [];
        setFiles(list);
        const preferred = list.find((f) => f.path === 'lib/main.dart') || list[0];
        if (preferred) setSelectedPath(preferred.path);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath);

  const handleCopy = () => {
    if (!activeFile?.content) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-3xl font-bold text-white">
            Flutter Android Project & Release APK Kit
          </h2>
          <p className="text-sm text-slate-400">
            Complete Dart source code, Material 3 esports theme, Android Gradle &
            manifest config, Cloud Functions, and Firestore security rules.
          </p>
        </div>

        <a
          href="/api/download-flutter-zip"
          download="ff-tournament-pro-flutter.zip"
          className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Download Flutter Project (.zip)
        </a>
      </div>

      {/* APK Build Quick Steps */}
      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <Terminal className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              Release APK Build Command
            </p>
            <code className="block font-mono text-emerald-400">
              flutter pub get && dart run flutter_launcher_icons && dart run
              flutter_native_splash:create && flutter build apk --release
            </code>
          </div>
        </div>
        <span className="font-mono text-slate-400 shrink-0">
          {files.length} project files bundled
        </span>
      </div>

      {/* Split Code Explorer */}
      <div className="bg-[#11151C] border border-[#232A36] rounded-2xl overflow-hidden grid lg:grid-cols-12 min-h-[540px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#232A36] p-3 max-h-[320px] lg:max-h-[620px] overflow-y-auto">
          <p className="px-3 py-2 text-xs font-semibold text-slate-400 flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-emerald-400" />
            ff_tournament_pro/
          </p>
          {loading ? (
            <p className="p-3 text-xs text-slate-500">Scanning project files...</p>
          ) : (
            <div className="space-y-0.5">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono truncate transition-colors flex items-center justify-between gap-2 ${
                    selectedPath === f.path
                      ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                      : 'text-slate-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="truncate">{f.path}</span>
                  <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                    {(f.size / 1024).toFixed(1)}K
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <div className="lg:col-span-8 flex flex-col bg-[#090B0E]">
          <div className="px-4 py-3 border-b border-[#232A36] bg-[#11151C] flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-slate-200 flex items-center gap-2 truncate">
              <FileCode2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {selectedPath}
            </span>
            {activeFile?.content && (
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#171C26] text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            )}
          </div>
          <div className="flex-1 p-4 overflow-auto max-h-[560px]">
            {activeFile?.isBinary ? (
              <div className="py-16 text-center text-xs text-slate-400">
                Binary asset ({activeFile.path}) — included inside the downloadable
                Flutter project archive.
              </div>
            ) : (
              <pre className="text-xs font-mono text-slate-200 leading-relaxed whitespace-pre">
                {activeFile?.content || 'Select a file to inspect its source code.'}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
