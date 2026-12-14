export interface DomainEvent {
  type: string;
  entity: string;
  entityId?: string;
  version: number;
  occurredAt: string;
  clientMutationId?: string;
  actorId?: string;
}

/** Realtime seam: currently a logged no-op. Later fans out to SSE/WebSocket without touching services/routes. */
export function publish(event: DomainEvent): void {
  console.log("[daypage:event]", JSON.stringify(event));
}
