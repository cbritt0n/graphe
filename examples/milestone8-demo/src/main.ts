/**
 * Module overview: examples/milestone8-demo/src/main.ts implements graphe source behavior for this module.
 */
import * as path from "node:path";
import { InMemoryGraphStorage } from "@graphe/adapter-memory-graph";
import { CrashCaptureService } from "@graphe/crash-capture";
import {
  buildGraphStateViewModel,
  createDefaultCommandContributions,
  createExtensionContributionManifest
} from "@graphe/editor-extension";
import { RemoteInspectorService } from "@graphe/remote-inspector";
import { Engine, ReplayRecorder, World, type EngineSystem } from "@graphe/runtime";
import { RuntimeTelemetryCollector, createTelemetrySystem, instrumentSystem } from "@graphe/telemetry";
import { TimelineProfiler } from "@graphe/timeline-profiler";

/**
 * Functionality: Executes the function `main` for this module.
 * Parameters: none.
 * Output: Promise<void>.
 */
async function main(): Promise<void> {
  const workspaceRoot = path.resolve(process.cwd(), "../..");

  const world = new World(new InMemoryGraphStorage());
  const engine = new Engine(world, { fixedDeltaTime: 1 / 30, seed: 8080 });

  const telemetry = new RuntimeTelemetryCollector();
  const profiler = new TimelineProfiler();
  const replay = new ReplayRecorder();

  const entityId = world.createEntity({ name: "telemetry_actor" });
  world.addComponent(entityId, "transform", { x: 0, y: 0, z: 0 });

  const moveSystem: EngineSystem = {
    name: "move_actor",
    phase: "simulation",
    run(activeWorld, _dt, context) {
      const matches = activeWorld.queryEntities(["transform"]);
      telemetry.recordQuery(matches.length);

      for (const match of matches) {
        const transform = match.components.transform;
        if (!transform) {
          continue;
        }

        activeWorld.updateComponent(match.components.transform.componentId, (current) => ({
          ...current,
          x: Number(current.x ?? 0) + 1,
          y: Number(current.y ?? 0) + (context.frameIndex % 2)
        }));
      }
    }
  };

  engine.registerSystem(instrumentSystem(moveSystem, telemetry));
  engine.registerSystem(createTelemetrySystem({ collector: telemetry }));

  await profiler.profileAsyncSection("engine_frames", async () => {
    for (let i = 0; i < 4; i += 1) {
      const context = await engine.tick(1 / 30);
      replay.captureFrame(world, context, 1 / 30);
    }
  });

  profiler.markInstant("post_frames", "runtime", { frameCount: 4 });

  const tracePath = profiler.writeTrace(path.resolve(workspaceRoot, "artifacts/milestone8-trace.json"));
  const traceSummary = profiler.summarize();
  const telemetrySummary = telemetry.summarize();

  const remoteInspector = new RemoteInspectorService({ host: "127.0.0.1", port: 0 });
  const remote = await remoteInspector.start();
  remoteInspector.publishSnapshot(world.exportSnapshot());
  remoteInspector.publishTelemetry(telemetry.exportTrace());
  remoteInspector.publishTrace(profiler.toTraceDocument());

  const extensionManifest = createExtensionContributionManifest();
  const extensionCommands = createDefaultCommandContributions();
  const graphView = buildGraphStateViewModel(world.exportSnapshot(), "Milestone8 Graph View");

  const crashCapture = new CrashCaptureService({
    reportDir: path.resolve(workspaceRoot, "artifacts/milestone8-crash"),
    metadata: {
      demo: "milestone8"
    },
    replayProvider: () =>
      replay.exportTape({
        engineSeed: engine.getSeed(),
        fixedDeltaTime: engine.getFixedDeltaTime(),
        metadata: { source: "milestone8-demo" }
      }),
    snapshotProvider: () => world.exportSnapshot()
  });

  const crashReport = crashCapture.captureError(new Error("synthetic_milestone8_error"), {
    phase: "demo",
    frameIndex: engine.getFrameIndex()
  });

  await remoteInspector.stop();

  console.log(
    `telemetry samples=${telemetrySummary.samples} avgFrameMs=${telemetrySummary.avgFrameMs.toFixed(2)} avgQueries=${telemetrySummary.avgQueriesPerFrame.toFixed(2)}`
  );
  console.log(
    `timeline events=${traceSummary.totalEvents} sections=${traceSummary.completedSections} maxSectionMs=${traceSummary.maxSectionDurationMs.toFixed(2)}`
  );
  console.log(`trace path=${tracePath}`);
  console.log(`remote inspector url=${remote.baseUrl}`);
  console.log(
    `editor extension commands=${extensionCommands.length} views=${extensionManifest.contributes.views.explorer.length} nodes=${graphView.nodes.length}`
  );
  console.log(`crash report path=${crashReport.reportPath}`);
  console.log(`replay path=${crashReport.replayPath ?? "n/a"} snapshot path=${crashReport.snapshotPath ?? "n/a"}`);
  console.log("milestone8 demo complete");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
