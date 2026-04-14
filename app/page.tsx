"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, Clock, Cpu, Layout, ListChecks, Quote, RefreshCw } from "lucide-react";

type PostsItems = {
  id: number;
  title: string;
  body: string;
};

type Quotes = {
  id: number;
  quote: string;
  author: string;
};

type Todos = {
  id: number;
  todo: string;
  completed: boolean;
};

type Combined = {
  duration: string;
  posts: { posts: PostsItems[] };
  quotes: { quotes: Quotes[] };
  todos: { todos: Todos[] };
};

type FetchState = {
  status: "idle" | "loading" | "success" | "error";
  error?: string;
  data?: Combined;
  frontendMs?: number;
};

type RunSample = {
  frontendMs: number;
  backendMs: number;
};

const ENDPOINTS = {
  sequential: "https://concurrency-golang.vercel.app/sequential",
  concurrent: "https://concurrency-golang.vercel.app/concurrent",
} as const;

const parseDurationToMs = (dur: string) => {
  if (!dur) return 0;
  const value = parseFloat(dur);
  if (dur.includes("ms")) return value;
  if (dur.includes("s")) return value * 1000;
  return value;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Home() {
  const [sequential, setSequential] = useState<FetchState>({ status: "idle" });
  const [concurrent, setConcurrent] = useState<FetchState>({ status: "idle" });
  const [batchSize, setBatchSize] = useState(10);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchErrors, setBatchErrors] = useState(0);
  const [sequentialRuns, setSequentialRuns] = useState<RunSample[]>([]);
  const [concurrentRuns, setConcurrentRuns] = useState<RunSample[]>([]);

  const fetchData = async (kind: keyof typeof ENDPOINTS) => {
    const setter = kind === "sequential" ? setSequential : setConcurrent;
    setter({ status: "loading" });

    const startedAt = performance.now();
    try {
      const response = await fetch(ENDPOINTS[kind]);
      if (!response.ok) throw new Error(`HTTP Error ${response.status}`);
      const data = (await response.json()) as Combined;
      const backendMs = parseDurationToMs(data.duration);

      setter({
        status: "success",
        data: {
          ...data,
          duration: backendMs.toFixed(0),
        },
        frontendMs: performance.now() - startedAt,
      });
    } catch (error) {
      setter({
        status: "error",
        error: error instanceof Error ? error.message : "Network failure",
      });
    }
  };

  const refresh = () => {
    fetchData("sequential");
    fetchData("concurrent");
  };

  const runBatch = async () => {
    if (isBatchRunning) return;
    setIsBatchRunning(true);
    setBatchProgress(0);
    setBatchErrors(0);
    setSequentialRuns([]);
    setConcurrentRuns([]);

    const totalRuns = Math.max(1, Math.min(50, batchSize));
    for (let i = 0; i < totalRuns; i += 1) {
      try {
        const sequentialStart = performance.now();
        const sequentialResponse = await fetch(ENDPOINTS.sequential);
        if (!sequentialResponse.ok) {
          throw new Error(`Sequential HTTP ${sequentialResponse.status}`);
        }
        const sequentialData = (await sequentialResponse.json()) as Combined;
        const sequentialBackendMs = parseDurationToMs(sequentialData.duration);
        const sequentialFrontendMs = performance.now() - sequentialStart;

        setSequentialRuns((prev) => [
          ...prev,
          { frontendMs: sequentialFrontendMs, backendMs: sequentialBackendMs },
        ]);

        const concurrentStart = performance.now();
        const concurrentResponse = await fetch(ENDPOINTS.concurrent);
        if (!concurrentResponse.ok) {
          throw new Error(`Concurrent HTTP ${concurrentResponse.status}`);
        }
        const concurrentData = (await concurrentResponse.json()) as Combined;
        const concurrentBackendMs = parseDurationToMs(concurrentData.duration);
        const concurrentFrontendMs = performance.now() - concurrentStart;

        setConcurrentRuns((prev) => [
          ...prev,
          { frontendMs: concurrentFrontendMs, backendMs: concurrentBackendMs },
        ]);
      } catch (error) {
        setBatchErrors((prev) => prev + 1);
      }

      setBatchProgress(i + 1);
      await sleep(150);
    }

    setIsBatchRunning(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const frontendDelta = useMemo(() => {
    if (!sequential.frontendMs || !concurrent.frontendMs) return 0;
    return sequential.frontendMs - concurrent.frontendMs;
  }, [sequential.frontendMs, concurrent.frontendMs]);

  const batchStats = useMemo(() => {
    const avg = (items: RunSample[], key: keyof RunSample) => {
      if (items.length === 0) return 0;
      return items.reduce((sum, item) => sum + item[key], 0) / items.length;
    };

    const min = (items: RunSample[], key: keyof RunSample) => {
      if (items.length === 0) return 0;
      return Math.min(...items.map((item) => item[key]));
    };

    const max = (items: RunSample[], key: keyof RunSample) => {
      if (items.length === 0) return 0;
      return Math.max(...items.map((item) => item[key]));
    };

    return {
      sequential: {
        avgFrontend: avg(sequentialRuns, "frontendMs"),
        avgBackend: avg(sequentialRuns, "backendMs"),
        minFrontend: min(sequentialRuns, "frontendMs"),
        maxFrontend: max(sequentialRuns, "frontendMs"),
        minBackend: min(sequentialRuns, "backendMs"),
        maxBackend: max(sequentialRuns, "backendMs"),
      },
      concurrent: {
        avgFrontend: avg(concurrentRuns, "frontendMs"),
        avgBackend: avg(concurrentRuns, "backendMs"),
        minFrontend: min(concurrentRuns, "frontendMs"),
        maxFrontend: max(concurrentRuns, "frontendMs"),
        minBackend: min(concurrentRuns, "backendMs"),
        maxBackend: max(concurrentRuns, "backendMs"),
      },
      runCount: Math.min(sequentialRuns.length, concurrentRuns.length),
    };
  }, [sequentialRuns, concurrentRuns]);

  const maxFrontend = Math.max(sequential.frontendMs || 0, concurrent.frontendMs || 0, 1);

  return (
    <main className="relative flex flex-col items-center min-h-screen p-8 lg:p-16">
      <div className="scanline" />
      
      <header className="w-full max-w-7xl border-b border-white/10 pb-12 mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Activity size={16} />
            <span className="text-[10px] uppercase tracking-[0.4em] font-mono">Performance Telemetry</span>
          </div>
          <h1 className="text-5xl lg:text-7xl font-display font-bold tracking-tighter uppercase italic leading-none text-white">
            Async Patterns <br />
            <span className="text-white/20">Analysis</span>
          </h1>
          <p className="max-w-xl text-muted-foreground text-sm leading-relaxed border-l border-white/10 pl-4 font-sans uppercase tracking-tight">
            Comparison of sequential vs concurrent data fetching strategies. Sequential patterns execute tasks one after another, whereas concurrent patterns initiate all tasks simultaneously.
          </p>
        </div>
        
        <div className="flex flex-col gap-4">
          <button 
            onClick={refresh}
            className="group flex items-center gap-3 bg-white text-black px-6 py-4 font-mono text-xs font-bold uppercase tracking-widest hover:bg-primary transition-all duration-300"
          >
            <RefreshCw size={14} className="group-hover:rotate-180 transition-transform duration-500" />
            Re-Initialize
          </button>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono uppercase">
            <label className="text-muted-foreground">Batch Runs</label>
            <input
              type="number"
              min={1}
              max={50}
              value={batchSize}
              onChange={(event) => setBatchSize(Number(event.target.value))}
              className="w-20 bg-black/60 border border-white/10 px-3 py-2 text-white"
            />
            <button
              onClick={runBatch}
              disabled={isBatchRunning}
              className="bg-primary/90 text-black px-4 py-2 font-bold tracking-widest disabled:opacity-40"
            >
              {isBatchRunning ? `Running ${batchProgress}/${Math.max(1, Math.min(50, batchSize))}` : "Run Batch"}
            </button>
          </div>
        </div>
      </header>

      <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-px bg-white/5 border border-white/5">
        <div className="bg-black p-8 lg:p-12 space-y-12">
          <PanelHeader title="Sequential" desc="Blocking execution pattern (T1 → T2 → T3)" type="sequential" />
          <TelemetryGrid 
            status={sequential.status} 
            frontendMs={sequential.frontendMs} 
            backendDuration={sequential.data?.duration}
            progress={(sequential.frontendMs || 0) / maxFrontend * 100}
          />
          <DataInspector data={sequential.data} status={sequential.status} />
        </div>

        <div className="bg-black p-8 lg:p-12 space-y-12">
          <PanelHeader title="Concurrent" desc="Parallel execution pattern (T1 || T2 || T3)" type="concurrent" />
          <TelemetryGrid 
            status={concurrent.status} 
            frontendMs={concurrent.frontendMs} 
            backendDuration={concurrent.data?.duration}
            progress={(concurrent.frontendMs || 0) / maxFrontend * 100}
          />
          <DataInspector data={concurrent.data} status={concurrent.status} />
        </div>
      </div>

      <footer className="w-full max-w-7xl mt-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-white">
        <div className="tech-card border-none bg-emerald-500/5">
          <span className="stat-label">System Result</span>
          <div className="mt-2 text-3xl font-display font-bold text-primary italic leading-tight">
            {frontendDelta > 0 ? "Concurrency Optimized" : "Stability Pattern"}
          </div>
        </div>
        
        <div className="tech-card border-none bg-white/5 md:col-span-2 flex flex-col justify-center p-8">
          <div className="flex justify-between items-baseline mb-6">
            <div className="flex flex-col gap-1">
              <span className="stat-label">Performance Efficiency</span>
              <span className="text-xl font-display font-bold text-white uppercase tracking-tight">Throughput Delta</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-mono font-bold text-primary">+{Math.abs(frontendDelta).toFixed(0)}</span>
              <span className="text-xs font-mono text-primary/60">MS</span>
            </div>
          </div>
          <div className="space-y-3">
            <div className="progress-strip h-3 bg-white/10">
              <div 
                className="progress-fill shadow-[0_0_15px_rgba(var(--primary),0.3)]" 
                style={{ width: `${Math.min(100, Math.abs(frontendDelta) / maxFrontend * 100)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
              <span>Latency Reduced</span>
              <span className="text-primary/80">Optimized Gain</span>
            </div>
          </div>
        </div>

        <div className="tech-card border-none bg-primary/10 border-l-2 border-primary p-4">
          <span className="stat-label block mb-2">Metric Definition</span>
          <p className="text-[10px] text-primary/80 uppercase font-mono leading-relaxed">
            <strong className="text-white">Server Execution:</strong> Pure processing time inside the backend logic.<br/>
            <strong className="text-white">Total Round-trip:</strong> Browser start → Server → Browser return (includes network overhead).
          </p>
        </div>
      </footer>

      <section className="w-full max-w-7xl mt-12 grid grid-cols-1 lg:grid-cols-3 gap-8 text-white">
        <div className="tech-card border-none bg-white/5 lg:col-span-2">
          <div className="flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <div>
                <span className="stat-label">Batch Summary</span>
                <h3 className="text-2xl font-display font-bold uppercase">Average Over {batchStats.runCount} Runs</h3>
              </div>
              <span className="text-xs font-mono text-muted-foreground">Errors: {batchErrors}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <span className="stat-label">Sequential Avg (Frontend)</span>
                <div className="text-2xl font-mono text-primary">{batchStats.sequential.avgFrontend.toFixed(0)} ms</div>
                <div className="text-[10px] font-mono text-muted-foreground">Min: {batchStats.sequential.minFrontend.toFixed(0)} ms | Max: {batchStats.sequential.maxFrontend.toFixed(0)} ms</div>
              </div>
              <div className="space-y-2">
                <span className="stat-label">Concurrent Avg (Frontend)</span>
                <div className="text-2xl font-mono text-primary">{batchStats.concurrent.avgFrontend.toFixed(0)} ms</div>
                <div className="text-[10px] font-mono text-muted-foreground">Min: {batchStats.concurrent.minFrontend.toFixed(0)} ms | Max: {batchStats.concurrent.maxFrontend.toFixed(0)} ms</div>
              </div>
              <div className="space-y-2">
                <span className="stat-label">Sequential Avg (Backend)</span>
                <div className="text-2xl font-mono text-primary">{batchStats.sequential.avgBackend.toFixed(0)} ms</div>
                <div className="text-[10px] font-mono text-muted-foreground">Min: {batchStats.sequential.minBackend.toFixed(0)} ms | Max: {batchStats.sequential.maxBackend.toFixed(0)} ms</div>
              </div>
              <div className="space-y-2">
                <span className="stat-label">Concurrent Avg (Backend)</span>
                <div className="text-2xl font-mono text-primary">{batchStats.concurrent.avgBackend.toFixed(0)} ms</div>
                <div className="text-[10px] font-mono text-muted-foreground">Min: {batchStats.concurrent.minBackend.toFixed(0)} ms | Max: {batchStats.concurrent.maxBackend.toFixed(0)} ms</div>
              </div>
            </div>
          </div>
        </div>

        <div className="tech-card border-none bg-emerald-500/10">
          <span className="stat-label">Average Delta</span>
          <div className="mt-4 text-4xl font-display font-bold text-primary">
            {(batchStats.sequential.avgFrontend - batchStats.concurrent.avgFrontend).toFixed(0)} ms
          </div>
          <p className="text-xs font-mono text-muted-foreground mt-2 uppercase">
            Positive values favor concurrency
          </p>
          <div className="progress-strip mt-4">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(100, Math.abs(batchStats.sequential.avgFrontend - batchStats.concurrent.avgFrontend) / Math.max(batchStats.sequential.avgFrontend, batchStats.concurrent.avgFrontend, 1) * 100)}%`
              }}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

function PanelHeader({ title, desc, type }: { title: string, desc: string, type: string }) {
  return (
    <div className="space-y-2 border-l-2 border-primary/20 pl-6 text-white">
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full ${type === 'concurrent' ? 'bg-primary' : 'bg-white/20'}`} />
        <h2 className="text-3xl font-display font-bold tracking-tight uppercase">{title}</h2>
      </div>
      <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">{desc}</p>
    </div>
  );
}

function TelemetryGrid({ status, frontendMs, backendDuration, progress }: any) {
  return (
    <div className="grid grid-cols-2 gap-8 relative text-white">
      <div className="space-y-4 group">
        <div className="flex items-center gap-1.5">
          <Clock size={12} className="text-muted-foreground" />
          <span className="stat-label">Total Round-trip</span>
        </div>
        <div className="flex items-end gap-2">
          <div className="stat-value">{frontendMs ? frontendMs.toFixed(0) : "---"}</div>
          <span className="text-[10px] font-mono mb-1 text-muted-foreground">MS</span>
        </div>
        <div className="progress-strip">
          <div className="progress-fill" style={{ width: `${progress}%`, opacity: status === 'loading' ? 0.3 : 1 }} />
        </div>
        <p className="text-[10px] font-sans text-muted-foreground leading-relaxed uppercase opacity-60">
          The full timeline from browser request start to data arrival. Includes network travel + server processing.
        </p>
      </div>
      
      <div className="space-y-4 group">
        <div className="flex items-center gap-1.5">
          <Cpu size={12} className="text-primary" />
          <span className="stat-label text-primary/80">Server Execution</span>
        </div>
        <div className="flex items-end gap-2">
          <div className="stat-value text-primary">{backendDuration ? backendDuration : "---"}</div>
          <span className="text-[10px] font-mono mb-1 text-primary/60">MS</span>
        </div>
        <div className="flex gap-1">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className={`h-1 flex-1 ${status === 'success' ? 'bg-primary' : 'bg-white/5'}`} />
          ))}
        </div>
        <p className="text-[10px] font-sans text-primary/60 leading-relaxed uppercase opacity-60">
          Isolated time spent on the backend assembling your data. This is what we are optimizing with concurrency.
        </p>
      </div>
    </div>
  );
}

function DataInspector({ data, status }: { data: Combined | undefined, status: string }) {
  if (status === 'loading') return (
    <div className="space-y-4 pt-8 border-t border-white/5 opacity-50 animate-pulse">
      {[1,2,3].map(i => <div key={i} className="h-16 bg-white/5 border border-white/10" />)}
    </div>
  );

  return (
    <div className="space-y-4 pt-8 border-t border-white/5 text-white">
      <div className="flex items-center gap-4 group cursor-default">
        <div className="p-3 bg-white/5 border border-white/10 group-hover:border-primary/50 transition-colors">
          <Layout size={18} className="text-muted-foreground group-hover:text-primary" />
        </div>
        <div className="flex-1">
          <span className="stat-label block">Object Type: Posts</span>
          <span className="text-xs font-mono uppercase text-white/70">{data?.posts?.posts.length || 0} Entities Detected</span>
        </div>
      </div>

      <div className="flex items-center gap-4 group cursor-default">
        <div className="p-3 bg-white/5 border border-white/10 group-hover:border-primary/50 transition-colors">
          <Quote size={18} className="text-muted-foreground group-hover:text-primary" />
        </div>
        <div className="flex-1">
          <span className="stat-label block">Object Type: Quotes</span>
          <span className="text-xs font-mono uppercase text-white/70">{data?.quotes?.quotes.length || 0} Entities Detected</span>
        </div>
      </div>

      <div className="flex items-center gap-4 group cursor-default">
        <div className="p-3 bg-white/5 border border-white/10 group-hover:border-primary/50 transition-colors">
          <ListChecks size={18} className="text-muted-foreground group-hover:text-primary" />
        </div>
        <div className="flex-1">
          <span className="stat-label block">Object Type: Todos</span>
          <span className="text-xs font-mono uppercase text-white/70">{data?.todos?.todos.length || 0} Entities Detected</span>
        </div>
      </div>
    </div>
  );
}
