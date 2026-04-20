/**
 * Module overview: packages/remote-inspector/src/index.ts implements graphe source behavior for this module.
 */
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import type { GraphSnapshot } from "@graphe/core";

export interface RemoteInspectorStartResult {
  host: string;
  port: number;
  baseUrl: string;
}

export interface RemoteInspectorOptions {
  host?: string;
  port?: number;
  snapshotProvider?: () => GraphSnapshot | undefined;
}

export interface RemoteInspectorPayload {
  snapshot?: GraphSnapshot;
  telemetry?: unknown;
  trace?: unknown;
}

/**
 * Functionality: Executes the function `writeJson` for this module.
 * Parameters:
 * - response (http.ServerResponse): HTTP response object.
 * - statusCode (number): response status code.
 * - payload (unknown): JSON payload body.
 * Output: no value (void).
 */
function writeJson(response: http.ServerResponse, statusCode: number, payload: unknown): void {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.end(JSON.stringify(payload, null, 2));
}

/**
 * Functionality: Executes the function `writeSse` for this module.
 * Parameters:
 * - response (http.ServerResponse): HTTP response object.
 * - eventName (string): event channel name.
 * - payload (unknown): event payload body.
 * Output: no value (void).
 */
function writeSse(response: http.ServerResponse, eventName: string, payload: unknown): void {
  response.write(`event: ${eventName}\n`);
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
}

export class RemoteInspectorService {
  private server?: http.Server;
  private readonly clients = new Set<http.ServerResponse>();
  private latest: RemoteInspectorPayload = {};

  /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - options (RemoteInspectorOptions): startup options including host, port, and snapshot provider.
   * Output: a configured instance of the enclosing class.
   */
  constructor(private readonly options: RemoteInspectorOptions = {}) {}

  /**
   * Functionality: Executes the method `start` for this module.
   * Parameters: none.
   * Output: Promise<RemoteInspectorStartResult>.
   */
  async start(): Promise<RemoteInspectorStartResult> {
    if (this.server) {
      const address = this.server.address() as AddressInfo;
      return {
        host: this.options.host ?? "127.0.0.1",
        port: address.port,
        baseUrl: `http://${this.options.host ?? "127.0.0.1"}:${address.port}`
      };
    }

    this.server = http.createServer((request, response) => {
      this.handleRequest(request, response);
    });

    const host = this.options.host ?? "127.0.0.1";
    const port = this.options.port ?? 0;

    await new Promise<void>((resolve, reject) => {
      if (!this.server) {
        reject(new Error("Remote inspector server unavailable during startup."));
        return;
      }

      this.server.once("error", reject);
      this.server.listen(port, host, () => {
        this.server?.off("error", reject);
        resolve();
      });
    });

    const address = this.server.address() as AddressInfo;
    return {
      host,
      port: address.port,
      baseUrl: `http://${host}:${address.port}`
    };
  }

  /**
   * Functionality: Executes the method `stop` for this module.
   * Parameters: none.
   * Output: Promise<void>.
   */
  async stop(): Promise<void> {
    const current = this.server;
    if (!current) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      current.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

    for (const client of this.clients) {
      client.end();
    }

    this.clients.clear();
    this.server = undefined;
  }

  /**
   * Functionality: Executes the method `publishSnapshot` for this module.
   * Parameters:
   * - snapshot (GraphSnapshot): graph snapshot broadcast to remote inspector clients.
   * Output: no value (void).
   */
  publishSnapshot(snapshot: GraphSnapshot): void {
    this.latest.snapshot = JSON.parse(JSON.stringify(snapshot)) as GraphSnapshot;
    this.broadcast("snapshot", this.latest.snapshot);
  }

  /**
   * Functionality: Executes the method `publishTelemetry` for this module.
   * Parameters:
   * - telemetry (unknown): telemetry payload broadcast to remote inspector clients.
   * Output: no value (void).
   */
  publishTelemetry(telemetry: unknown): void {
    this.latest.telemetry = telemetry;
    this.broadcast("telemetry", telemetry);
  }

  /**
   * Functionality: Executes the method `publishTrace` for this module.
   * Parameters:
   * - trace (unknown): timeline trace payload broadcast to remote inspector clients.
   * Output: no value (void).
   */
  publishTrace(trace: unknown): void {
    this.latest.trace = trace;
    this.broadcast("trace", trace);
  }

  /**
   * Functionality: Executes the method `handleRequest` for this module.
   * Parameters:
   * - request (http.IncomingMessage): incoming HTTP request.
   * - response (http.ServerResponse): outgoing HTTP response.
   * Output: no value (void).
   */
  private handleRequest(request: http.IncomingMessage, response: http.ServerResponse): void {
    const method = request.method ?? "GET";
    const url = request.url ?? "/";

    if (method === "GET" && url === "/health") {
      writeJson(response, 200, { ok: true });
      return;
    }

    if (method === "GET" && url === "/snapshot") {
      const snapshot = this.latest.snapshot ?? this.options.snapshotProvider?.();
      writeJson(response, snapshot ? 200 : 404, snapshot ?? { message: "snapshot unavailable" });
      return;
    }

    if (method === "GET" && url === "/telemetry") {
      writeJson(response, this.latest.telemetry ? 200 : 404, this.latest.telemetry ?? { message: "telemetry unavailable" });
      return;
    }

    if (method === "GET" && url === "/trace") {
      writeJson(response, this.latest.trace ? 200 : 404, this.latest.trace ?? { message: "trace unavailable" });
      return;
    }

    if (method === "GET" && url === "/events") {
      response.statusCode = 200;
      response.setHeader("content-type", "text/event-stream");
      response.setHeader("cache-control", "no-cache");
      response.setHeader("connection", "keep-alive");
      response.flushHeaders?.();

      this.clients.add(response);
      writeSse(response, "connected", { connected: true });

      request.on("close", () => {
        this.clients.delete(response);
      });

      return;
    }

    writeJson(response, 404, { message: `not found: ${method} ${url}` });
  }

  /**
   * Functionality: Executes the method `broadcast` for this module.
   * Parameters:
   * - eventName (string): event name used for SSE message.
   * - payload (unknown): serialized event payload.
   * Output: no value (void).
   */
  private broadcast(eventName: string, payload: unknown): void {
    for (const client of this.clients) {
      writeSse(client, eventName, payload);
    }
  }
}
